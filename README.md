# Resolve Hub

Trang web tự học DaVinci Resolve 21.1 bằng tiếng Việt: lộ trình bài học, minh họa tương tác, danh mục, phím tắt và thuật ngữ.

## Mở Hub

- Xem trực tuyến: https://congrender.github.io/DavinciResolve-Hub/
- Mở `hub/web/index.html` bằng trình duyệt, không cần cài gì.
- Trên Windows có Python, chạy `Mo-Resolve-Hub.bat` để đọc và tìm trong manual ngay trong Hub. Cách này đọc PDF thẳng từ thư mục dự án, xem mục dưới.

## Đọc manual trong Hub

Repo không chứa tài liệu của Blackmagic Design hay văn bản trích từ đó. Trên bản web, bấm một số trang rồi chọn file PDF của bạn một lần; file được giữ trong trình duyệt trên máy bạn, không gửi lên mạng, và xóa được trong Cài đặt.

Để dùng khung đọc khi chạy `Mo-Resolve-Hub.bat`, tải hai tệp sau từ trang của Blackmagic Design và đặt ở thư mục gốc:

- [DaVinci_Resolve_21.1_Reference_Manual.pdf](https://documents.blackmagicdesign.com/UserManuals/DaVinci_Resolve_21.1_Reference_Manual.pdf)
- [DaVinci_Resolve_21_New_Features_Guide.pdf](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_21_New_Features_Guide.pdf)

Tìm kiếm trong manual và việc build lại còn cần thư mục `output/`, do `extract_manual.py` tạo từ PDF.

## Cấu trúc

- `hub/lessons`, `hub/modules`, `hub/content`: nội dung nguồn
- `hub/web`: trang web; `hub/web/data` do lệnh build tạo ra, không sửa tay
- `hub/hub_tool.py`: kiểm tra và build (`python hub/hub_tool.py build`)
- `hub/serve.py`: máy chủ chạy trên máy cá nhân cho khung đọc manual

DaVinci Resolve là nhãn hiệu của Blackmagic Design. Đây là dự án học tập độc lập, không do Blackmagic Design phát hành. PDF.js trong `hub/web/vendor/pdfjs` dùng giấy phép Apache 2.0.
