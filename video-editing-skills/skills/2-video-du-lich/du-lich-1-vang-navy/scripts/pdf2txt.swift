// Đọc chữ từ PDF (lịch trình Google Docs xuất PDF qua rclone). Chạy: swift pdf2txt.swift file.pdf
import PDFKit
let d = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
print(d.string ?? "")
