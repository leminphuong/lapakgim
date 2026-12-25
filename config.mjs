// Đổi tên, mô tả và địa chỉ site tại đây.
// analyticsId: mã Google Analytics; để trống để tắt.
export default {
  name: 'Simulator',
  tagline: 'Radar game browser Indonesia',
  siteUrl: 'https://simulator-id.pages.dev',
  source: process.env.SOURCE_URL || 'https://mainseru-id.pages.dev', // chỉ sync.mjs dùng, không hiện trên site
  analyticsId: 'G-Q4KYFFJHQN',
  hidden: ['badminton-27'], // slug game đã gỡ khỏi trang; sync.mjs bỏ qua dù trang nguồn vẫn còn
};

// Các nước khác. Nội dung ở data/<mã>.json, chữ trên giao diện ở locales.mjs.
export const sites = {
  tw: { name: 'Simulator', tagline: '台灣網頁遊戲雷達', siteUrl: 'https://simulator-tw.pages.dev', analyticsId: '' },
  th: { name: 'Simulator', tagline: 'เรดาร์เกมเบราว์เซอร์ไทย', siteUrl: 'https://simulator-th.pages.dev', analyticsId: '' },
  jp: { name: 'Simulator', tagline: '日本のブラウザゲームレーダー', siteUrl: 'https://simulator-jp.pages.dev', analyticsId: '' },
};
