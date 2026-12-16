import Darwin
import WebKit

@MainActor
final class CutConsole {
    private weak var web: EditorWeb?
    private let workspace: URL
    private var size = winsize(ws_row: 32, ws_col: 80, ws_xpixel: 0, ws_ypixel: 0)
    private var reader: DispatchSourceRead?
    private var writer: DispatchSourceWrite?
    private var observer: DispatchSourceProcess?
    private var pending = Data()
    private var master: Int32 = -1
    private var pid: pid_t = 0
    var active: Bool { pid > 0 }

    init(web: EditorWeb, workspace: URL) {
        self.web = web
        self.workspace = workspace
    }

    func start(_ choice: ModelChoice) throws {
        guard !active else { throw POSIXError(.EBUSY) }
        let fm = FileManager.default
        let paths = [fm.homeDirectoryForCurrentUser.path + "/.local/bin", "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/Applications/Gemini.app/Contents/Helpers"] + (ProcessInfo.processInfo.environment["PATH"] ?? "").split(separator: ":").map(String.init)
        guard let program = paths.map({ $0 + "/" + choice.provider }).first(where: fm.isExecutableFile(atPath:)) else {
            throw POSIXError(.ENOENT)
        }
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = paths.joined(separator: ":")
        env["PWD"] = workspace.path
        env["TERM"] = "xterm-256color"
        env["COLORTERM"] = "truecolor"
        env["LANG"] = env["LANG"] ?? "en_US.UTF-8"

        // Prepare storage before fork. The child must not call Foundation or allocate before exec.
        let programPath = strdup(program)!
        let directory = strdup(workspace.path)!
        let args = [programPath] + choice.flags.map { strdup($0) } + [nil]
        let vars = env.map { strdup("\($0.key)=\($0.value)") } + [nil]
        defer { args.forEach { free($0) }; free(directory); vars.forEach { free($0) } }
        let child = args.withUnsafeBufferPointer { argv in
            vars.withUnsafeBufferPointer { envp in
                let child = forkpty(&master, nil, nil, &size)
                if child == 0 {
                    if chdir(directory) == 0 { execve(programPath, argv.baseAddress!, envp.baseAddress!) }
                    _exit(126)
                }
                return child
            }
        }
        guard child > 0 else { throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO) }
        pid = child
        let fd = master
        _ = fcntl(fd, F_SETFD, FD_CLOEXEC)
        _ = fcntl(fd, F_SETFL, O_NONBLOCK)
        let input = DispatchSource.makeReadSource(fileDescriptor: fd, queue: .main)
        input.setCancelHandler { close(fd) }
        input.setEventHandler { [weak self] in
            guard let self, self.pid == child else { return }
            self.readOutput()
        }
        reader = input
        input.resume()
        let exit = DispatchSource.makeProcessSource(identifier: child, eventMask: .exit, queue: .main)
        exit.setEventHandler { [weak self] in
            guard let self, self.pid == child else { return }
            var status: Int32 = 0
            while waitpid(child, &status, 0) == -1 && errno == EINTR {}
            self.readOutput()
            let signal = status & 127
            self.finish(signal == 0 ? (status >> 8) & 255 : 128 + signal)
        }
        observer = exit
        exit.resume()
    }

    private func readOutput() {
        var bytes = [UInt8](repeating: 0, count: 65536)
        let n = read(master, &bytes, bytes.count)
        if n > 0 {
            let block = Data(bytes.prefix(n)).base64EncodedString()
            #if WEB_BRIDGE
            web?.event("data", block)
            #else
            web?.evaluateJavaScript("window.cutTerminalData('\(block)')")
            #endif
        }
    }

    func resize(cols: Int, rows: Int) {
        size.ws_col = UInt16(clamping: max(cols, 1))
        size.ws_row = UInt16(clamping: max(rows, 1))
        if active { _ = ioctl(master, TIOCSWINSZ, &size) }
    }

    func send(_ value: String) throws {
        guard active else { throw POSIXError(.ENOTCONN) }
        pending.append(contentsOf: value.utf8)
        flush()
    }

    private func flush() {
        while !pending.isEmpty {
            let n = pending.withUnsafeBytes { write(master, $0.baseAddress, $0.count) }
            if n > 0 { pending.removeFirst(n); continue }
            if n < 0 && errno == EINTR { continue }
            if n < 0 && errno == EAGAIN {
                if writer == nil {
                    let retry = DispatchSource.makeWriteSource(fileDescriptor: master, queue: .main)
                    retry.setEventHandler { [weak self] in self?.flush() }
                    writer = retry
                    retry.resume()
                }
                return
            }
            pending.removeAll()
        }
        writer?.cancel()
        writer = nil
    }

    private func finish(_ status: Int32) {
        observer?.cancel()
        observer = nil
        writer?.cancel()
        writer = nil
        pending.removeAll()
        reader?.cancel()
        reader = nil
        master = -1
        pid = 0
        #if WEB_BRIDGE
        web?.event("exit", status)
        #else
        web?.evaluateJavaScript("window.cutTerminalExit(\(status))")
        #endif
    }

    func stop() {
        guard active else { return }
        let child = pid
        // forkpty makes its child a session and group leader. Never target the parent group.
        if kill(-child, SIGHUP) != 0 { kill(child, SIGHUP) }
        finish(128 + SIGHUP)
        DispatchQueue.global().async {
            for _ in 0..<20 {
                if waitpid(child, nil, WNOHANG) != 0 { return }
                usleep(50000)
            }
            if waitpid(child, nil, WNOHANG) == 0 {
                kill(-child, SIGKILL)
                _ = waitpid(child, nil, 0)
            }
        }
    }
}
