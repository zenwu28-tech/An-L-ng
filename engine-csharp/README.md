# MakerForge 2D — C# (.NET 8) + Raylib-cs + rlImGui MVP

## Yêu cầu cài đặt
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)

## Chạy Editor Desktop Offline
```bash
cd engine-csharp
dotnet restore
dotnet run
```

## Đóng gói file `.exe` độc lập (Windows x64)
```bash
dotnet publish -c Release -r win-x64 --self-contained -p:PublishSingleFile=true
```
File `.exe` sẽ nằm trong `bin/Release/net8.0/win-x64/publish/MakerForge2D.exe`.

## Phím tắt & Thao tác mẫu
- **Map Mode:** Chọn Tile ở bảng bên trái, click/kéo chuột trái lên Viewport để vẽ (Brush / Fill / Erase) với Auto-tile tự nối viền.
- **Event Mode:** Chọn Prefab ở bảng bên trái, click Viewport để đặt Entity tại tọa độ pixel tự do. Chọn Entity rồi bấm **+ Add Event Command** ở bảng bên phải để mở Popup thêm khối lệnh.
- **Physics Collider:** Xem và chỉnh kích thước Hitbox AABB/Circle trực tiếp.
- **Custom Database (F9):** Mở bảng dữ liệu tùy biến, thêm cột động và thêm/sửa dữ liệu.
- **Playtest:** Bấm nút Playtest để chạy game ngay: dùng **WASD / Phím mũi tên** để di chuyển tự do từng pixel, bấm **E / Space** để tương tác hội thoại.
