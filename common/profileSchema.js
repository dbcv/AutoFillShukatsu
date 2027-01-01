/**
 * ユーザー共通プロフィールスキーマと変換ユーティリティ
 */

// 都道府県一覧とJISコード (01〜47)
export const PREFECTURES = [
  { code: "01", name: "北海道" },
  { code: "02", name: "青森県" },
  { code: "03", name: "岩手県" },
  { code: "04", name: "宮城県" },
  { code: "05", name: "秋田県" },
  { code: "06", name: "山形県" },
  { code: "07", name: "福島県" },
  { code: "08", name: "茨城県" },
  { code: "09", name: "栃木県" },
  { code: "10", name: "群馬県" },
  { code: "11", name: "埼玉県" },
  { code: "12", name: "千葉県" },
  { code: "13", name: "東京都" },
  { code: "14", name: "神奈川県" },
  { code: "15", name: "新潟県" },
  { code: "16", name: "富山県" },
  { code: "17", name: "石川県" },
  { code: "18", name: "福井県" },
  { code: "19", name: "山梨県" },
  { code: "20", name: "長野県" },
  { code: "21", name: "岐阜県" },
  { code: "22", name: "静岡県" },
  { code: "23", name: "愛知県" },
  { code: "24", name: "三重県" },
  { code: "25", name: "滋賀県" },
  { code: "26", name: "京都府" },
  { code: "27", name: "大阪府" },
  { code: "28", name: "兵庫県" },
  { code: "29", name: "奈良県" },
  { code: "30", name: "和歌山県" },
  { code: "31", name: "鳥取県" },
  { code: "32", name: "島根県" },
  { code: "33", name: "岡山県" },
  { code: "34", name: "広島県" },
  { code: "35", name: "山口県" },
  { code: "36", name: "徳島県" },
  { code: "37", name: "香川県" },
  { code: "38", name: "愛媛県" },
  { code: "39", name: "高知県" },
  { code: "40", name: "福岡県" },
  { code: "41", name: "佐賀県" },
  { code: "42", name: "長崎県" },
  { code: "43", name: "熊本県" },
  { code: "44", name: "大分県" },
  { code: "45", name: "宮崎県" },
  { code: "46", name: "鹿児島県" },
  { code: "47", name: "沖縄県" }
];

// デフォルトプロフィール構造
export const DEFAULT_USER_PROFILE = {
  // 基本情報
  personal: {
    lastName: "",          // 姓 (漢字) 例: 山田
    firstName: "",         // 名 (漢字) 例: 太郎
    lastNameKana: "",      // セイ (全角カナ) 例: ヤマダ
    firstNameKana: "",     // メイ (全角カナ) 例: タロウ
    gender: "male",        // "male" | "female" | "other" | ""
    birthYear: "",         // 例: "2004"
    birthMonth: "",        // 例: "04"
    birthDay: "",          // 例: "01"
  },
  
  // 現住所
  address: {
    postalCode1: "",       // 郵便番号上3桁 例: "100"
    postalCode2: "",       // 郵便番号下4桁 例: "0001"
    prefecture: "",        // 都道府県名 例: "東京都"
    cityAndStreet: "",     // 市区町村・番地 例: "千代田区千代田1-1"
    building: "",          // 建物・部屋番号 例: "〇〇ビル 2F"
  },

  // 連絡先
  contact: {
    email: "",             // PCメールアドレス 例: "taro.yamada@example.com"
    mobileEmail: "",       // 携帯メールアドレス（任意）
    phone1: "",            // 固定電話 市外局番 例: "03"
    phone2: "",            // 固定電話 市内局番 例: "1234"
    phone3: "",            // 固定電話 番号 例: "5678"
    mobile1: "",           // 携帯電話 例: "090"
    mobile2: "",           // 携帯電話 例: "1234"
    mobile3: "",           // 携帯電話 例: "5678"
  },

  // 学歴・所属
  education: {
    schoolType: "university", // "university" (大学) | "graduate" (大学院修士) | "doctor" (大学院博士) | "junior_college" | "vocational"
    schoolName: "",           // 共通学校名 例: "東京大学"
    schoolInitial: "",        // 学校名頭文字 例: "ト"
    facultyName: "",          // 学部・研究科 例: "経済学部"
    departmentName: "",       // 学科・専攻 例: "経済学科"
    bunri: "bun",             // "bun" (文系) | "ri" (理系) | "other"
    graduationYear: "",       // 卒業予定年 例: "2028"
    graduationMonth: "03",    // 卒業予定月 例: "03"
    graduationStatus: "expected", // "expected" (見込み) | "graduated" (既卒)

    // i-webs 専用設定
    iwebs: {
      schoolName: "",         // 例: "東京大学" (大学院生も大学名で登録)
      schoolInitial: "",      // 例: "ト"
      facultyName: "",        // 例: "経済学研究科" または "経済学部"
      departmentName: "",     // 例: "経済学科"
    },

    // SONAR ATS (snar.jp) 専用設定
    sonar: {
      schoolTypeCategory: "1", // 1=国立大, 2=公立大, 3=私立大, 4=国立大学院, 5=公立大学院, 6=私立大学院, 7=国立短大, 8=公立短大, 9=私立短大, 10=高専, 11=専門, 12=海外大, 0=その他
      schoolName: "",          // 例: "東京大学" または "北海道教育大学大学院"
      schoolInitial: "",       // 例: "ト"
      facultyName: "",         // 例: "経済学部"
      departmentName: "",      // 例: "経済学科"
      keitoName: "",           // 系統区分 例: "社会科学/商学・経済学"
    },

    // 大学院生向けの出身大学情報 (i-webs等用)
    undergrad: {
      schoolName: "",         // 出身大学名 例: "東京大学"
      schoolInitial: "",      // 出身大学名頭文字 例: "ト"
      facultyName: "",        // 出身学部名 例: "経済学部"
      departmentName: "",     // 出身学科名 例: "経済学科"
      entranceYear: "",       // 出身大学 入学年 例: "2020"
      entranceMonth: "04",    // 出身大学 入学月 例: "04"
      graduationYear: "",     // 出身大学 卒業年 例: "2024"
      graduationMonth: "03",  // 出身大学 卒業月 例: "03"
    }
  }
};

/**
 * 五十音頭文字（カナ/ひらがな）を i-webs / SONAR ATS のグループ値（例: "トド", "カガ", "ア" など）に正規化
 */
export function normalizeKanaInitial(char) {
  if (!char) return "";
  const hira = char.trim().charAt(0);
  const kana = hiraToKana(hira);

  const map = {
    'ア': 'ア', 'イ': 'イ', 'ウ': 'ウ', 'エ': 'エ', 'オ': 'オ',
    'カ': 'カガ', 'ガ': 'カガ', 'キ': 'キギ', 'ギ': 'キギ', 'ク': 'クグ', 'グ': 'クグ', 'ケ': 'ケゲ', 'ゲ': 'ケゲ', 'コ': 'コゴ', 'ゴ': 'コゴ',
    'サ': 'サザ', 'ザ': 'サザ', 'シ': 'シジ', 'ジ': 'シジ', 'ス': 'スズ', 'ズ': 'スズ', 'セ': 'セゼ', 'ゼ': 'セゼ', 'ソ': 'ソゾ', 'ゾ': 'ソゾ',
    'タ': 'タダ', 'ダ': 'タダ', 'チ': 'チヂ', 'ヂ': 'チヂ', 'ツ': 'ツヅ', 'ヅ': 'ツヅ', 'テ': 'テデ', 'デ': 'テデ', 'ト': 'トド', 'ド': 'トド',
    'ナ': 'ナ', 'ニ': 'ニ', 'ヌ': 'ヌ', 'ネ': 'ネ', 'ノ': 'ノ',
    'ハ': 'ハバパ', 'バ': 'ハバパ', 'パ': 'ハバパ',
    'ヒ': 'ヒビピ', 'ビ': 'ヒビピ', 'ピ': 'ヒビピ',
    'フ': 'フブプ', 'ブ': 'フブプ', 'プ': 'フブプ',
    'ヘ': 'ヘベペ', 'ベ': 'ヘベペ', 'ペ': 'ヘベペ',
    'ホ': 'ホボポ', 'ボ': 'ホボポ', 'ポ': 'ホボポ',
    'マ': 'マ', 'ミ': 'ミ', 'ム': 'ム', 'メ': 'メ', 'モ': 'モ',
    'ヤ': 'ヤ', 'ユ': 'ユ', 'ヨ': 'ヨ',
    'ラ': 'ラ', 'リ': 'リ', 'ル': 'ル', 'レ': 'レ', 'ロ': 'ロ',
    'ワ': 'ワ', 'ヲ': 'ヲ', 'ン': 'ン'
  };

  return map[kana] || kana;
}

/**
 * 都道府県名からJISコード（2桁文字列: "01"〜"47"）を取得
 */
export function getPrefectureCode(prefectureName) {
  if (!prefectureName) return "";
  const cleanName = prefectureName.trim();
  const found = PREFECTURES.find(p => p.name === cleanName || p.name.startsWith(cleanName) || cleanName.startsWith(p.name.replace(/[都府県]$/, '')));
  return found ? found.code : "";
}

/**
 * JISコードから都道府県名を取得
 */
export function getPrefectureNameByCode(code) {
  if (!code) return "";
  const padded = String(code).padStart(2, '0');
  const found = PREFECTURES.find(p => p.code === padded);
  return found ? found.name : "";
}

/**
 * メールアドレスをユーザー名(アカウント)とドメインに分割
 */
export function splitEmail(email) {
  if (!email || !email.includes('@')) {
    return { account: email || "", domain: "" };
  }
  const parts = email.split('@');
  return {
    account: parts[0] || "",
    domain: parts.slice(1).join('@') || ""
  };
}

/**
 * 郵便番号の正規化と分割
 */
export function parsePostalCode(postalCode) {
  const digits = String(postalCode || "").replace(/[^0-9]/g, '');
  return {
    postalCode1: digits.slice(0, 3),
    postalCode2: digits.slice(3, 7),
    full: digits,
    hyphenated: digits.length === 7 ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}` : digits
  };
}

/**
 * 電話番号の正規化
 */
export function formatPhoneNumber(p1, p2, p3) {
  const parts = [p1, p2, p3].map(p => String(p || "").replace(/[^0-9]/g, '')).filter(Boolean);
  return {
    hyphenated: parts.join('-'),
    full: parts.join(''),
    p1: parts[0] || "",
    p2: parts[1] || "",
    p3: parts[2] || ""
  };
}

/**
 * 半角英数字・記号を全角に変換
 */
export function toFullWidth(str) {
  if (!str) return "";
  return String(str)
    .replace(/[A-Za-z0-9]/g, s => String.fromCharCode(s.charCodeAt(0) + 0xFEE0))
    .replace(/-/g, 'ー')
    .replace(/\s/g, '　');
}

/**
 * 全角英数字・記号を半角に変換
 */
export function toHalfWidth(str) {
  if (!str) return "";
  return String(str)
    .replace(/[！-～]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
    .replace(/　/g, ' ')
    .replace(/ー/g, '-');
}

/**
 * ひらがなを全角カタカナに変換
 */
export function hiraToKana(str) {
  if (!str) return "";
  return String(str).replace(/[\u3041-\u3096]/g, match => {
    return String.fromCharCode(match.charCodeAt(0) + 0x60);
  });
}
