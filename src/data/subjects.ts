import { SubjectId, SubjectMeta, Unit } from '../types/study';

export const SUBJECTS: SubjectMeta[] = [
  {
    id: 'chinese',
    name: '國語',
    publisher: '翰林版',
    color: '#E15B4C',
    bgSoft: '#FEF2F0',
    borderSoft: '#FAD4CE',
    textAccent: '#C53D2E',
    examRangeLabel: '六上 第7～12課',
    iconName: 'BookOpen',
  },
  {
    id: 'math',
    name: '數學',
    publisher: '南一版',
    color: '#2563EB',
    bgSoft: '#EFF6FF',
    borderSoft: '#BFDBFE',
    textAccent: '#1D4ED8',
    examRangeLabel: '六上 第5～8單元',
    iconName: 'Calculator',
  },
  {
    id: 'science',
    name: '自然',
    publisher: '康軒版',
    color: '#10B981',
    bgSoft: '#ECFDF5',
    borderSoft: '#A7F3D0',
    textAccent: '#047857',
    examRangeLabel: '六上 第3～4單元',
    iconName: 'FlaskConical',
  },
  {
    id: 'social',
    name: '社會',
    publisher: '康軒版',
    color: '#D97706',
    bgSoft: '#FFFBEB',
    borderSoft: '#FDE68A',
    textAccent: '#B45309',
    examRangeLabel: '六上 第3～4單元',
    iconName: 'Globe2',
  },
  {
    id: 'english',
    name: '英語',
    publisher: '翰林版',
    color: '#7C3AED',
    bgSoft: '#F5F3FF',
    borderSoft: '#DDD6FE',
    textAccent: '#6D28D9',
    examRangeLabel: 'Here We Go 7 U3～U4',
    iconName: 'Languages',
  },
];

export const SUBJECT_MAP: Record<SubjectId, SubjectMeta> = SUBJECTS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SubjectId, SubjectMeta>,
);

export const BUILTIN_UNITS: Unit[] = [
  // 國語 (翰林六上 第7~12課)
  { id: 'zh-l7', subjectId: 'chinese', title: '第七課：跟著公共藝術去旅行', subtitle: '記敘文・公共藝術與空間美感' },
  { id: 'zh-l8', subjectId: 'chinese', title: '第八課：街頭藝術家', subtitle: '記敘文・堅持夢想與生活觀察' },
  { id: 'zh-l9', subjectId: 'chinese', title: '第九課：戲臺上的她與他', subtitle: '人物傳記・歌仔戲與傳統戲曲創新' },
  { id: 'zh-l10', subjectId: 'chinese', title: '第十課：過故人莊', subtitle: '孟浩然五言律詩・田園友情' },
  { id: 'zh-l11', subjectId: 'chinese', title: '第十一課：來一碗溫暖的羹湯', subtitle: '生活散文・溫暖人情與感恩' },
  { id: 'zh-l12', subjectId: 'chinese', title: '第十二課：存根', subtitle: '生活隨筆・語文統整與修辭成語' },

  // 數學 (南一六上 第4~8單元 + 升私中)
  { id: 'ma-u4', subjectId: 'math', title: '第四單元：圓周長和圓面積', subtitle: '圓周率・圓面積・複合圖形' },
  { id: 'ma-u5', subjectId: 'math', title: '第五單元：比和比值', subtitle: '相等的比・最簡整數比・比例應用' },
  { id: 'ma-u6', subjectId: 'math', title: '第六單元：扇形的弧長和面積', subtitle: '圓心角・幾分之幾圓・複合圖形' },
  { id: 'ma-u7', subjectId: 'math', title: '第七單元：速率', subtitle: '秒速／分速／時速換算・平均速率' },
  { id: 'ma-u8', subjectId: 'math', title: '第八單元：數量關係', subtitle: '間隔與植樹・年齡差・圖形規律' },
  { id: 'ma-priv', subjectId: 'math', title: '南一版升私中挑戰題', subtitle: '升私中考題（一）～（三）綜合實戰' },

  // 自然 (康軒六上 第3~4單元)
  { id: 'sc-u3', subjectId: 'science', title: '第三單元：動物大解密', subtitle: '運動方式與構造・呼吸器官・生態保育' },
  { id: 'sc-u4', subjectId: 'science', title: '第四單元：電磁作用', subtitle: '地磁與指北針・電流磁效應・電磁鐵應用' },

  // 社會 (康軒六上 第3~4單元)
  { id: 'so-u3', subjectId: 'social', title: '第三單元：戰後經濟發展、轉型與生活', subtitle: '土地改革・加工出口區・十大建設・科技島' },
  { id: 'so-u4', subjectId: 'social', title: '第四單元：都市、鄉村的互動與發展', subtitle: '城鄉分工・都市化問題・永續與地方創生' },

  // 英語 (翰林六上 Here We Go 7)
  { id: 'en-u3', subjectId: 'english', title: 'Unit 3: What Do You Do on Weekends?', subtitle: '休閒活動片語・do / does 問答' },
  { id: 'en-u4', subjectId: 'english', title: 'Unit 4: What Time Do You Get Up?', subtitle: '日常作息動詞・時間點表達 (at)' },
  { id: 'en-rev', subjectId: 'english', title: 'Review 2 & Culture: Happy New Year!', subtitle: '三單動詞變化・時間介系詞・新年文化' },
];
