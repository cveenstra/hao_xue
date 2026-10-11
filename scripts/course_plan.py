"""Hand-curated course plan: which words go in which unit, the short English shown for each,
and the inline grammar tips. Every gloss must be a substring of one of the word's CC-CEDICT senses
(build_data.py enforces this). Words marked extra are not on the HSK 2.0 lists but are verified in CC-CEDICT."""

# (unit title, HSK level, [words]); words in teaching order. "长:zhang3" picks a reading.
UNITS = [
    ("Hello", 1, ["你", "好", "你好", "我", "是", "不", "谢谢", "不客气", "再见", "对不起", "没关系", "请"]),
    ("Who is it?", 1, ["他", "她", "我们", "人", "叫", "名字", "什么", "谁", "老师", "学生", "同学", "朋友", "先生", "小姐"]),
    ("Numbers", 1, ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "几", "多少", "个", "岁"]),
    ("Family and home", 1, ["爸爸", "妈妈", "儿子", "女儿", "家", "有", "没有", "的", "和", "爱", "喜欢", "狗", "猫"]),
    ("Food and drink", 1, ["吃", "喝", "水", "茶", "米饭", "菜", "苹果", "水果", "杯子", "想", "买", "钱", "块", "饭店"]),
    ("Questions", 1, ["吗", "呢", "没", "这", "那", "哪", "哪儿", "些", "怎么", "怎么样", "都", "很", "太", "了"]),
    ("Time", 1, ["今天", "明天", "昨天", "现在", "点", "分钟", "上午", "中午", "下午", "时候", "年", "月", "号", "星期"]),
    ("Places", 1, ["在", "去", "来", "回", "住", "北京", "中国", "商店", "医院", "学校", "出租车", "飞机", "坐", "开", "前面", "后面", "里", "上", "下"]),
    ("Everyday life", 1, ["看", "看见", "听", "说", "读", "写", "字", "书", "本", "汉语", "学习", "工作", "医生", "做", "睡觉", "打电话", "电视", "电影", "电脑", "会", "能", "认识", "东西", "衣服", "桌子", "椅子"]),
    ("Weather and feelings", 1, ["天气", "冷", "热", "下雨", "高兴", "漂亮", "大", "小", "多", "少", "喂", "一点儿"]),
    ("More family", 2, ["哥哥", "姐姐", "弟弟", "妹妹", "孩子", "丈夫", "妻子", "男", "女", "您", "大家", "它", "服务员", "姓"]),
    ("Describing things", 2, ["白", "黑", "红", "颜色", "高", "长", "新", "快", "慢", "贵", "便宜", "好吃", "真", "非常", "最", "对", "错", "比"]),
    ("Shopping and eating", 2, ["要", "给", "卖", "件", "两", "百", "千", "零", "鸡蛋", "羊肉", "鱼", "牛奶", "面条", "西瓜", "咖啡", "票"]),
    ("Time and routines", 2, ["早上", "晚上", "小时", "时间", "去年", "生日", "日", "每", "第一", "起床", "上班", "已经", "正在", "开始", "完", "就", "还", "再", "次", "一下", "等"]),
    ("Getting around", 2, ["机场", "火车站", "公共汽车", "宾馆", "房间", "教室", "公司", "门", "路", "旁边", "左边", "右边", "外", "离", "远", "近", "从", "往", "到", "进", "出", "走", "过"]),
    ("Free time and health", 2, ["唱歌", "跳舞", "跑步", "游泳", "打篮球", "踢足球", "运动", "旅游", "玩", "洗", "穿", "休息", "生病", "身体", "药", "眼睛", "累", "忙", "笑", "长:zhang3", "手机", "手表", "报纸", "铅笔"]),
    ("Weather and school", 2, ["晴", "阴", "雪", "快乐", "考试", "课", "题", "问题", "问", "告诉", "说话", "介绍", "懂", "知道", "觉得", "希望", "意思", "事情", "准备", "帮助", "送"]),
    ("Linking ideas", 2, ["因为", "所以", "虽然", "但是", "为什么", "可以", "可能", "让", "找", "别", "吧", "得", "着", "也", "一起"]),
]

# Short English to show. Must be a substring of a CC-CEDICT sense for the chosen reading.
GLOSS = {
    "你好": "hello", "好": "good", "我": "I; me", "是": "to be", "不": "no; not so", "谢谢": "thank you",
    "不客气": "you're welcome", "再见": "goodbye", "对不起": "I'm sorry", "没关系": "it doesn't matter", "请": "please",
    "你": "you", "他": "he", "她": "she", "我们": "we; us", "人": "person; people", "叫": "to call", "名字": "name",
    "什么": "what?", "谁": "who", "老师": "teacher", "学生": "student", "同学": "classmate", "朋友": "friend",
    "先生": "mister (Mr.)", "小姐": "miss", "一": "one", "二": "two", "三": "three", "四": "four", "五": "five",
    "六": "six", "七": "seven", "八": "eight", "九": "nine", "十": "ten", "几": "how many", "多少": "how much?; how many?",
    "个": "classifier", "岁": "classifier for years (of age)", "爸爸": "dad", "妈妈": "mother", "儿子": "son", "女儿": "daughter",
    "家": "home", "有": "to have; there is", "没有": "to not have", "的": "~'s (possessive particle)", "和": "and",
    "爱": "to love", "喜欢": "to like", "狗": "dog", "猫": "cat", "吃": "to eat", "喝": "to drink", "水": "water",
    "茶": "tea", "米饭": "(cooked) rice", "菜": "dish (of food)", "苹果": "apple", "水果": "fruit", "杯子": "cup",
    "想": "to want (to)", "买": "to buy", "钱": "money", "块": "classifier for money", "饭店": "restaurant",
    "吗": "question particle for \"yes-no\" questions", "呢": "what about...?", "这": "this; these", "那": "that",
    "哪": "which", "哪儿": "where?", "些": "some, a few, several", "怎么": "how?", "怎么样": "how about?",
    "都": "all; both", "没": "not", "很": "very; quite", "太": "too (much)", "了": "completed action marker",
    "今天": "today", "明天": "tomorrow", "昨天": "yesterday", "现在": "now", "点": "o'clock", "分钟": "minute",
    "上午": "morning", "中午": "noon", "下午": "afternoon", "时候": "time", "年": "year", "月": "month",
    "号": "day of the month", "星期": "week", "在": "to be (located) at", "去": "to go", "来": "to come",
    "回": "to go back", "住": "to live; to reside", "北京": "Beijing", "中国": "China", "商店": "store; shop",
    "医院": "hospital", "学校": "school", "出租车": "taxi", "飞机": "airplane", "坐": "to sit", "开": "to open",
    "前面": "in front", "后面": "behind", "里": "inside", "上": "above", "下": "below",
    "看": "to see; to look at", "看见": "to see; to catch sight of", "听": "to listen to; to hear", "说": "to speak; to talk; to say",
    "读": "to read aloud", "写": "to write", "字": "character", "书": "book", "本": "classifier for books",
    "汉语": "Chinese language", "学习": "to learn; to study", "工作": "to work", "医生": "doctor", "做": "to do",
    "睡觉": "to sleep", "打电话": "to make a telephone call", "电视": "television; TV", "电影": "movie; film", "电脑": "computer",
    "会": "can; to have the skill", "能": "to be able to", "认识": "to know", "东西": "thing", "衣服": "clothes",
    "桌子": "table", "椅子": "chair", "天气": "weather", "冷": "cold", "热": "hot (of weather)", "下雨": "to rain",
    "高兴": "happy", "漂亮": "pretty; beautiful", "大": "big; large", "小": "small", "多": "many; much",
    "少": "few", "喂": "hello (when answering the phone)", "一点儿": "a bit; a little bit",
    "哥哥": "older brother", "姐姐": "older sister", "弟弟": "younger brother", "妹妹": "younger sister",
    "孩子": "child", "丈夫": "husband", "妻子": "wife", "男": "male", "女": "female", "您": "you (courteous",
    "大家": "everyone", "它": "it", "服务员": "waiter", "姓": "to be surnamed", "白": "white", "黑": "black",
    "红": "red", "颜色": "color", "高": "tall", "长": "long", "新": "new", "快": "quick", "慢": "slow",
    "贵": "expensive", "便宜": "cheap; inexpensive", "好吃": "tasty; delicious", "真": "really", "非常": "very; really",
    "最": "most", "对": "right; correct", "错": "wrong", "比": "to compare", "要": "to want; to need", "给": "to give",
    "卖": "to sell", "件": "classifier for events, things, clothes etc", "两": "two", "百": "hundred", "千": "thousand",
    "零": "zero", "鸡蛋": "egg", "羊肉": "mutton", "鱼": "fish", "牛奶": "cow's milk", "面条": "noodles",
    "西瓜": "watermelon", "咖啡": "coffee", "票": "ticket", "早上": "early morning", "晚上": "evening",
    "小时": "hour", "时间": "time", "去年": "last year", "生日": "birthday", "日": "day of the month", "每": "each",
    "第一": "first", "起床": "to get up", "上班": "to go to work", "已经": "already", "正在": "in the process of",
    "开始": "to begin; to start", "完": "to finish", "就": "as soon as", "还": "still", "再": "again",
    "次": "time", "一下": "a bit", "等": "to wait for", "机场": "airport", "火车站": "train station",
    "公共汽车": "bus", "宾馆": "hotel", "房间": "room", "教室": "classroom", "公司": "company", "门": "door",
    "路": "road", "旁边": "side", "左边": "left", "右边": "right side", "外": "outside", "离": "from",
    "远": "far", "近": "near", "从": "from", "往": "towards", "到": "to arrive", "进": "to enter", "出": "to go out",
    "走": "to walk", "过": "to cross", "唱歌": "to sing a song", "跳舞": "to dance", "跑步": "to jog",
    "游泳": "to swim", "运动": "sports", "旅游": "travel", "玩": "to play", "洗": "to wash", "穿": "to wear",
    "休息": "to rest", "生病": "to fall ill", "身体": "the body", "药": "medicine", "眼睛": "eye", "累": "tired",
    "忙": "busy", "笑": "to laugh; to smile", "长:zhang3": "to grow", "手机": "cell phone", "手表": "wristwatch",
    "报纸": "newspaper", "铅笔": "pencil", "晴": "clear", "阴": "overcast", "雪": "snow", "快乐": "happy; joyful",
    "考试": "exam", "课": "class", "题": "exam question", "问题": "question", "问": "to ask", "告诉": "to tell",
    "说话": "to talk", "介绍": "to introduce", "懂": "to understand", "知道": "to know", "觉得": "to feel that",
    "希望": "to hope", "意思": "meaning", "事情": "matter; thing", "准备": "to prepare", "帮助": "to help",
    "送": "to give (as a present)", "因为": "because", "所以": "therefore", "虽然": "although", "但是": "but; however",
    "为什么": "why?", "可以": "can", "可能": "possible", "让": "to let sb do sth", "找": "to look for", "别": "don't",
    "吧": "modal particle indicating suggestion", "得": "structural particle", "着": "aspect particle", "也": "also; too",
    "一起": "together",
}

# Phrases with no CC-CEDICT headword: built from verified parts.
PHRASES = {
    "打篮球": {"parts": ["打", "篮球"], "english": "to play basketball", "pinyin_num": "da3 lan2 qiu2", "trad": "打籃球"},
    "踢足球": {"parts": ["踢", "足球"], "english": "to play soccer", "pinyin_num": "ti1 zu2 qiu2", "trad": "踢足球"},
}
# The part glosses used to justify the phrase English (each must be a CC-CEDICT substring).
PHRASE_PART_GLOSS = {"打": "a semantically light transitive verb", "篮球": "basketball", "踢": "to play (e.g. soccer)", "足球": "soccer ball"}

# A short note shown on the word card (original text).
NOTES = {
    "个": "The everyday measure word: 一个人 one person, 三个苹果 three apples.",
    "了": "Marks a completed action or a change: 我吃了 I ate; 下雨了 it's started raining.",
    "的": "Joins a describer to a noun: 我的书 my book, 漂亮的猫 a pretty cat.",
    "吗": "Turns a statement into a yes/no question: 你好吗？",
    "呢": "Bounces a question back: 我很好，你呢？ I'm fine, and you?",
    "块": "Spoken word for yuan: 三块钱 three yuan.",
    "本": "Measure word for books: 一本书 one book.",
    "两": "Use 两 (not 二) before a measure word: 两个人 two people.",
    "得": "Links a verb to how well it's done: 说得很好 speaks very well.",
    "着": "Shows an ongoing state: 门开着 the door is open.",
    "吧": "Softens a suggestion: 我们走吧 let's go.",
    "次": "Counts occurrences: 一次 once, 两次 twice.",
    "件": "Measure word for clothes and matters: 一件衣服 a piece of clothing.",
    "长": "Reading cháng = long. The same character read zhǎng means to grow.",
    "长:zhang3": "Reading zhǎng = to grow. The same character read cháng means long.",
    "喂": "What you say when you pick up the phone.",
}

# Inline grammar tips: key word -> (title, explanation, example zh, example en). Examples are checked:
# every word in them must be a course word, and they are marked composed in SOURCES.md.
GRAMMAR = {
    "是": ("是 links two nouns", "Use 是 for 'A is B' when B is a noun. Adjectives don't take 是: say 我很高兴, not 我是高兴.", "我是学生。", "I am a student."),
    "不": ("不 makes things negative", "Put 不 before a verb or adjective. 不 changes to bú before a 4th tone: 不是 búshì.", "我不是老师。", "I am not a teacher."),
    "吗": ("Yes/no questions with 吗", "Add 吗 to the end of a statement. Word order stays the same.", "你是学生吗？", "Are you a student?"),
    "什么": ("Question words stay in place", "Chinese doesn't move question words to the front. Put 什么 where the answer goes.", "你叫什么名字？", "What is your name?"),
    "个": ("Measure words", "A number needs a measure word before the noun. 个 is the general one.", "我有三个朋友。", "I have three friends."),
    "的": ("的 for possession and description", "X 的 Y means X's Y. With close family it's often dropped: 我妈妈.", "这是我的书。", "This is my book."),
    "有": ("有 and 没有", "有 means to have or there is. Its negative is always 没有, never 不有.", "我没有猫。", "I don't have a cat."),
    "了": ("了 for completed actions", "Put 了 after a verb (or at the end) when something has happened.", "我吃了米饭。", "I ate rice."),
    "都": ("都 goes before the verb", "都 (all) comes after the subject and before the verb.", "我们都是学生。", "We are all students."),
    "现在": ("Time words come early", "Time words go before the verb, usually right after the subject or at the start.", "我明天去北京。", "I'm going to Beijing tomorrow."),
    "在": ("在 for location", "Subject + 在 + place. 在 also goes before a place where an action happens.", "我在家。", "I'm at home."),
    "会": ("会 and 能", "会 is a learned skill (I can speak Chinese). 能 is ability or permission right now.", "我会说汉语。", "I can speak Chinese."),
    "没有": ("不 vs 没", "不 negates the present, future and habits. 没 (没有) negates the past and 有.", "我昨天没去学校。", "I didn't go to school yesterday."),
    "比": ("Comparisons with 比", "A 比 B + adjective. Don't add 很: 他比我高.", "哥哥比我高。", "My older brother is taller than me."),
    "正在": ("正在 for actions in progress", "正在 + verb means doing it right now, often with 呢 at the end.", "我正在看书呢。", "I'm reading right now."),
    "因为": ("因为…所以…", "Chinese often marks both halves: 因为 (because) … 所以 (so) ….", "因为下雨，所以我不去。", "Because it's raining, I'm not going."),
}

# Readings where the HSK list shows a spoken (sandhi or neutral-tone) form; CC-CEDICT's citation reading is used,
# and the app shows the spoken form with its sandhi rules. 一点儿's gloss is checked against 一点.
READING = {"不客气": "bu4 ke4 qi5", "个": "ge4", "哪": "na3", "一点儿": "yi1 dian3 r5", "一起": "yi1 qi3", "一下": "yi1 xia4",
           "已经": "yi3 jing1", "知道": "zhi1 dao4", "长": "chang2", "长:zhang3": "zhang3", "喂": "wei2"}
GLOSS_VIA = {"一点儿": "一点"}
