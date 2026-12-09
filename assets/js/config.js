/* Cấu hình KhoFile.
   Để bật lưu trữ thật (tài khoản + file dùng chung cho mọi người):
   1. Tạo dự án miễn phí tại supabase.com
   2. Chạy file supabase/schema.sql trong SQL Editor
   3. Lấy Project URL và anon public key tại Project Settings > API
   4. Dán vào hai ô bên dưới rồi commit lên GitHub */

window.KHOFILE_CONFIG = {
  supabaseUrl: 'https://ghtblvnlibhfdgmukkg.supabase.co',
  supabaseAnonKey: 'sb_publishable_YZ6DYSsGB1VVCYkNp8KOew_gVLgLX_5',
  bucket: 'files',
  maxFileSize: 50 * 1024 * 1024,   // 50 MB mỗi file
  maxTotalSize: 200 * 1024 * 1024  // 200 MB cho mỗi tài khoản
};
