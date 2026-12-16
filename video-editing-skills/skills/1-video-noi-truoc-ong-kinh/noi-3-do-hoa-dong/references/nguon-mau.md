# Nguồn gốc mẫu

| Mẫu | Dựa trên | Giấy phép | Phần lấy về |
|---|---|---|---|
| Đồ Hoạ Động | talking-head-editor, Griffin Wooldridge | MIT | `motion-kit.js`, `cine.js`, `cine.css`, grain, chuẩn chuyển động; đổi font và màu sang Playfair/Montserrat navy-vàng, ví dụ run viết lại cho khung dọc |

Giấy phép MIT của bản gốc: `assets/do-hoa-dong/LICENSE-griffin-talking-head-editor.txt`. Font theo SIL OFL 1.1, giấy phép nằm cạnh file font.

## Quét mã độc trước khi chạy repo lạ

Khi thử các repo mẫu trên GitHub đã gặp một repo caption Remotion chứa mã độc giấu sau hàng trăm dấu cách ở cuối dòng trong `index.ts`: nó đọc một giao dịch Ethereum qua API công khai rồi chạy nội dung bằng `new Function` + `createRequire`. Trước khi `npm install` hay render repo nào mới tải về:

```bash
grep -rnE "new Function|createRequire|eval\(|child_process|ethplorer|publicnode|atob\(" --include=*.{js,ts,tsx,mjs,cjs} . | grep -v node_modules
awk 'length > 400 {print FILENAME": "FNR}' $(git ls-files '*.ts' '*.tsx' '*.js')
```

Có kết quả lạ thì xoá repo, không chạy.
