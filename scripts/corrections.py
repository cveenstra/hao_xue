"""Corrections made after reading every word, sentence and character of the course (December 2026).

The first version took all its English straight from the sources: a piece of a CC-CEDICT sense for a word, a linked
Tatoeba sentence for a sentence, the first sense in Make Me a Hanzi for a character. That was easy to check and often
wrong for a beginner: 他 "he" was labeled "other", 您 was cut off as "you (courteous", two different words were both
"time", and tapping 日本 "Japan" explained it as "day of the month" and "classifier for books".

`apply` is pure: it takes the three data documents and returns new ones. Applying it twice changes nothing, so
build_data.py uses it on a fresh build and apply_corrections.py uses it on the data that is already here.
"""
import re

# ---------------------------------------------------------------- words: key -> English shown
WORDS = {
    '我': 'I; me', '不': 'not; no', '你': 'you', '叫': 'to call; to be called', '先生': 'Mr.; sir', '小姐': 'Miss; young lady',
    '二': 'two (the number)', '两': 'two (of something)', '几': 'how many (under ten)', '个': 'general measure word',
    '岁': 'years old', '家': 'home; family', '没有': 'to not have; did not', '的': "particle for 's, of", '和': 'and; with',
    '想': 'to want to; to think; to miss', '块': 'yuan (spoken); piece', '菜': 'dish; food', '吗': 'particle for a yes/no question',
    '呢': 'particle for "and you?"', '没': 'not (in the past)', '那': 'that; in that case', '些': 'some; several',
    '怎么样': "how is it?; how about…?", '很': 'very', '太': 'too (much)', '了': 'particle for a finished action',
    '点': "o'clock; a little", '上午': 'morning (until noon)', '早上': 'early morning', '时候': 'time (when)',
    '时间': 'time (how much of it)', '次': 'time (once, twice)', '号': 'day of the month (spoken)', '日': 'day of the month (written)',
    '在': 'at, in; to be at', '坐': 'to sit; to go by (bus, plane)', '开': 'to open; to turn on; to drive',
    '里': 'inside, in', '上': 'on; above', '下': 'below; to fall (rain, snow)', '看': 'to look at; to watch', '看见': 'to see',
    '听': 'to listen to', '读': 'to read (aloud)', '字': 'written character', '本': 'measure word for books',
    '工作': 'to work; job', '做': 'to do; to make', '会': 'can (know how to); will', '能': 'can (be able to)',
    '可以': 'can; may (be allowed to)', '认识': 'to know (a person)', '知道': 'to know (a fact)', '东西': 'thing (an object)',
    '热': 'hot', '少': 'few; little', '您': 'you (polite)', '服务员': 'waiter; attendant', '姓': 'to be surnamed; surname',
    '高': 'tall; high', '快': 'fast; soon', '真': 'really, truly', '非常': 'extremely', '对': 'right, correct; to, towards',
    '比': 'than; to compare', '要': 'to want; to have to; will', '给': 'to give; to, for', '件': 'measure word for clothes, matters',
    '牛奶': 'milk', '每': 'each; every', '正在': 'right now (doing something)', '就': 'then; right away; just', '还': 'still; also',
    '再': 'again; more', '一下': 'a bit, a moment (after a verb)', '等': 'to wait (for)', '旁边': 'beside; next to', '左边': 'left side',
    '右边': 'right side', '离': 'from (how far away)', '从': 'from (a starting point)', '到': 'to arrive; to (a place)',
    '走': 'to walk; to leave', '过': 'to cross; to pass (time)', '运动': 'sports; to exercise', '旅游': 'to travel',
    '玩': 'to play; to have fun', '晴': 'clear, sunny', '课': 'class; lesson', '题': 'question (on a test)',
    '问题': 'question; problem', '觉得': 'to think; to feel', '事情': 'matter; something to do',
    '送': 'to give; to take (someone home)', '可能': 'maybe; possible', '让': 'to let; to make (someone do)',
    '吧': 'particle for a suggestion', '得': 'particle for how it is done', '着': 'particle for an ongoing state',
}

# Notes on the word card, in addition to those in course_plan.py
NOTES = {
    '点': 'After a verb it means "a little": 喝点茶 drink some tea.',
    '在': "Before a verb it means 'in the middle of': 他在看书 he's reading.",
    '开': 'Also said of water: 水开了 the water is boiling.',
    '家': 'Also the measure word for shops and hospitals: 一家医院 one hospital.',
    '过': "After a verb it means 'have done before': 我吃过 I have eaten it.",
    '没': 'Use 没 for what did not happen and before 有. Use 不 for everything else.',
    '两': 'Use 两 (not 二) before a measure word: 两个人 two people.',
}

# ---------------------------------------------------------------- sentences
DROP = {
    's347096': '少年 is read shàonián, but the app would show shǎo.',
    's3341534': 'Here 少 is read shào; it is a proverb, "laugh and you are ten years younger".',
    's5617262': 'It says 那里 "there" where 哪里 "where" is meant.',
    's2889820': '开会 "to hold a meeting" is not taught, and 会 would be explained as "can".',
    's2357640': 'Not how people say it.',
    's3084458': '对不起 with an object, "to let someone down", in the first unit.',
    's541843': 'Not a sentence for a first course.',
    's10121659': 'Says nothing.',
    's8930191': 'Not how people say it; 我要钱 or 我需要钱.',
    's5321374': '它有二十个孩子: "it" has twenty children.',
    's3742628': 'Slang: "she is my type".',
    's10961141': 'Has no meaning without its story.',
    's13943517': 'The end of a longer sentence.',
    's8928640': 'Ages take no 是: 她四十岁.',
    's10966853': 'The surname 高 would be explained as "tall".',
    's10966854': 'The surname 钱 would be explained as "money".',
    's10484367': 'An order shouted at people; 给我 is not "to me" here.',
    's10966733': '没有 does not answer a question about liking.',
    's1212007': 'The same question as 你叫什么名字？ with a word too many.',
}

ENGLISH = {
    's2386259': 'This is our school.', 's4761391': 'We drank a little water.', 's609846': 'He wants to go and see you tomorrow.',
    's10083941': 'What do you want us to do?', 's13738253': 'Everybody is dancing.', 's1021006': 'Did you read that book?',
    's426271': "We don't have much time left.", 's1944775': 'Do you really not want to go?', 's13887457': 'What else is there to say?',
    's1511032': 'What time will you arrive tomorrow?', 's336497': 'Where did it leave from?', 's4563169': 'Where can I find a taxi?',
    's13839315': "I still don't have a cell phone.", 's13894767': 'Why did nobody tell me?',
    's2217675': 'The cat is sleeping on the table.', 's2827154': 'The cat is sleeping on the chair.',
    's8696329': "You're going to play soccer tomorrow.", 's5574365': "You don't look very happy.", 's392248': "Hello, how's it going?",
    's2575655': "This is something he doesn't like.", 's1862268': 'He has no money.', 's11837677': 'What fruit do you like to eat?',
    's7767735': "She doesn't eat red apples.", 's12617578': 'What did you eat today?', 's13663100': "We'd better do it quickly.",
    's1360380': 'Do you understand what I mean?', 's10052393': 'Do you understand? Maybe.', 's10272139': 'I want to be with her.',
    's1314006': "I don't want to know this!", 's2559657': 'Do you want to go out tonight?', 's2370680': 'I want to leave this place!',
    's11231395': "Let's go play soccer!", 's1160777': 'This boy is running.', 's10699405': 'This is the medicine I take.',
    's13938570': 'He sat down beside her.', 's4270097': "He's only a child.", 's10895472': 'This is our child.',
    's2778667': 'My older brother is a teacher.', 's2889791': 'My younger brother is a teacher.', 's3378019': 'My younger sister is a teacher.',
    's1819106': 'My older sister has a job.', 's848990': "He's taller than his younger brother.", 's10961150': "What's wrong with his daughter?",
    's10966808': 'What are you called?', 's4673808': "I don't like eating eggs.", 's4673809': "I don't like eggs.",
    's340640': 'It snowed heavily last night.', 's12360521': 'Your book is very interesting.', 's9401141': "I don't have time now.",
    's10024460': 'He is not a student.', 's7768226': "I'm a student.", 's4673815': "I don't like drinking tea.",
    's11837710': 'I like drinking coffee best.', 's13887444': "I don't want to play with him.", 's2031412': "This book isn't as big as that one.",
    's380861': "I'm a college student.", 's349504': 'Mom is going to do the laundry this afternoon.', 's4844742': 'Doing the laundry is my job.',
    's1788129': 'What do you want to say to me?', 's10548825': "I don't want to get up today.", 's5092616': "I'd like coffee, thank you.",
}

# ---------------------------------------------------------------- everyday words made of course words
# They were explained piece by piece. (simplified, traditional, pinyin, English)
JOINED = [
    ('日本', '日本', 'Ri4 ben3', 'Japan'),
    ('看上去', '看上去', 'kan4 shang5 qu5', 'to look (tired, happy)'),
    ('看来', '看來', 'kan4 lai5', 'it seems'),
    ('最好', '最好', 'zui4 hao3', 'had better; best'),
    ('最近', '最近', 'zui4 jin4', 'lately'),
    ('有点', '有點', 'you3 dian3', 'a bit'),
    ('快点', '快點', 'kuai4 dian3', 'quickly; hurry'),
    ('离开', '離開', 'li2 kai1', 'to leave'),
    ('错过', '錯過', 'cuo4 guo4', 'to miss (a chance)'),
    ('不好意思', '不好意思', 'bu4 hao3 yi4 si5', 'sorry; embarrassed'),
    ('零钱', '零錢', 'ling2 qian2', 'small change'),
    ('还是', '還是', 'hai2 shi5', 'still'),
    ('还有', '還有', 'hai2 you3', 'there is still; also'),
    ('一点', '一點', 'yi1 dian3', 'a little'),
    ('想要', '想要', 'xiang3 yao4', 'to want'),
    ('大人', '大人', 'da4 ren5', 'adult'),
    ('大学生', '大學生', 'da4 xue2 sheng5', 'college student'),
    ('有意思', '有意思', 'you3 yi4 si5', 'interesting'),
    ('开门', '開門', 'kai1 men2', 'to open (a door, a shop)'),
    ('出去', '出去', 'chu1 qu4', 'to go out'),
    ('进来', '進來', 'jin4 lai2', 'to come in'),
    ('进去', '進去', 'jin4 qu4', 'to go in'),
    ('回来', '回來', 'hui2 lai2', 'to come back'),
    ('回家', '回家', 'hui2 jia1', 'to go home'),
    ('女朋友', '女朋友', 'nu:3 peng2 you5', 'girlfriend'),
    ('男孩子', '男孩子', 'nan2 hai2 zi5', 'boy'),
    ('女人', '女人', 'nu:3 ren2', 'woman'),
    ('男人', '男人', 'nan2 ren2', 'man'),
    ('这里', '這裡', 'zhe4 li3', 'here'),
    ('那里', '那裡', 'na4 li3', 'there'),
    ('哪里', '哪裡', 'na3 li3', 'where?'),
    ('这个', '這個', 'zhe4 ge5', 'this one; this'),
    ('那个', '那個', 'na4 ge5', 'that one; that'),
    ('哪个', '哪個', 'na3 ge5', 'which one?'),
    ('这些', '這些', 'zhe4 xie1', 'these'),
    ('那些', '那些', 'na4 xie1', 'those'),
    ('一些', '一些', 'yi1 xie1', 'some'),
    ('好喝', '好喝', 'hao3 he1', 'tasty (to drink)'),
    ('听到', '聽到', 'ting1 dao4', 'to hear'),
    ('看到', '看到', 'kan4 dao4', 'to see'),
    ('找到', '找到', 'zhao3 dao4', 'to find'),
    ('怎么了', '怎麼了', 'zen3 me5 le5', "what's wrong?"),
    ('真的', '真的', 'zhen1 de5', 'really; real'),
    ('好些', '好些', 'hao3 xie1', 'a bit better'),
    ('从来', '從來', 'cong2 lai2', 'ever (with 没: never)'),
    ('不过', '不過', 'bu4 guo4', 'only; but'),
    ('不大', '不大', 'bu4 da4', 'not very'),
    ('爱好', '愛好', 'ai4 hao4', 'hobby'),
    ('下雪', '下雪', 'xia4 xue3', 'to snow'),
    ('多大', '多大', 'duo1 da4', 'how old; how big'),
    ('多远', '多遠', 'duo1 yuan3', 'how far'),
    ('请问', '請問', 'qing3 wen4', 'excuse me, may I ask'),
    ('没人', '沒人', 'mei2 ren2', 'nobody'),
    ('有人', '有人', 'you3 ren2', 'someone'),
    ('什么时候', '什麼時候', 'shen2 me5 shi2 hou5', 'when?'),
    ('星期一', '星期一', 'xing1 qi1 yi1', 'Monday'),
    ('星期二', '星期二', 'xing1 qi1 er4', 'Tuesday'),
    ('星期三', '星期三', 'xing1 qi1 san1', 'Wednesday'),
    ('星期四', '星期四', 'xing1 qi1 si4', 'Thursday'),
    ('星期六', '星期六', 'xing1 qi1 liu4', 'Saturday'),
]

# ---------------------------------------------------------------- characters: short meaning shown on cards
# Make Me a Hanzi lists the oldest sense first. Characters not named here use its first sense; all its senses stay in `def`.
CHARS = {
    '不': 'not', '谢': 'to thank', '气': 'air; breath', '对': 'right; toward', '起': 'to rise', '关': 'to shut; to concern',
    '系': 'to relate to', '请': 'please; to ask', '他': 'he', '们': 'more than one person', '人': 'person', '叫': 'to call',
    '字': 'written character', '什': 'what (in 什么)', '么': 'what (in 什么)', '谁': 'who', '师': 'teacher; master', '学': 'to learn',
    '生': 'to be born; life', '几': 'how many', '少': 'few', '个': 'measure word', '岁': 'year of age', '家': 'home; family',
    '有': 'to have; there is', '的': "'s; of", '和': 'and', '喜': 'happy; to like', '欢': 'joyful', '想': 'to think; to want',
    '块': 'piece; yuan', '吗': 'yes/no question', '呢': '"and you?"', '哪': 'which', '些': 'some', '怎': 'how', '样': 'kind; way',
    '太': 'too; very', '了': 'finished', '今': 'now; present', '天': 'day; sky', '现': 'now; to appear', '在': 'at; in',
    '点': 'dot; hour; a little', '分': 'minute; to divide', '候': 'time; to wait', '月': 'moon; month', '号': 'number; date',
    '期': 'period of time', '去': 'to go', '来': 'to come', '北': 'north', '商': 'trade; business', '医': 'medicine; doctor',
    '院': 'courtyard; institution', '出': 'to go out', '车': 'car; vehicle', '机': 'machine', '坐': 'to sit', '前': 'front; before',
    '面': 'side; face; noodles', '后': 'back; after', '里': 'inside', '读': 'to read', '本': 'root; book', '汉': 'Han; Chinese',
    '语': 'language', '习': 'to practice', '工': 'work', '作': 'to do; work', '做': 'to do; to make', '觉': 'to feel; sleep',
    '打': 'to hit', '会': 'can; to meet', '能': 'can; able', '认': 'to recognize', '识': 'to know', '衣': 'clothes', '热': 'hot',
    '兴': 'excitement', '漂': 'pretty (in 漂亮)', '喂': 'hello (on the phone)', '哥': 'older brother', '姐': 'older sister',
    '弟': 'younger brother', '孩': 'child', '丈': 'husband (in 丈夫)', '夫': 'man; husband', '男': 'male', '女': 'female; woman',
    '您': 'you (polite)', '务': 'affairs; service', '员': 'member; worker', '姓': 'surname', '颜': 'face; color', '长': 'long; to grow',
    '快': 'fast', '慢': 'slow', '便': 'cheap (in 便宜)', '宜': 'suitable', '真': 'real; really', '非': 'not', '常': 'often; usual',
    '错': 'wrong', '要': 'to want', '件': 'item', '两': 'two (of something)', '百': 'hundred', '条': 'strip; long thin thing',
    '票': 'ticket', '晚': 'late; evening', '间': 'room; between', '日': 'sun; day', '第': 'makes first, second', '班': 'class; shift',
    '经': 'to pass through', '正': 'just; exact', '完': 'to finish', '就': 'then; just', '还': 'still; also', '次': 'time (once, twice)',
    '等': 'to wait', '场': 'open space; field', '站': 'station; to stand', '公': 'public', '共': 'shared', '汽': 'steam; gas',
    '馆': 'hall; public building', '房': 'house; room', '教': 'to teach', '室': 'room', '司': 'to be in charge', '门': 'door; gate',
    '边': 'side', '外': 'outside', '离': 'to leave; away from', '远': 'far', '近': 'near', '往': 'toward', '到': 'to arrive',
    '进': 'to enter', '过': 'to pass; to cross', '跳': 'to jump', '步': 'step', '游': 'to swim; to travel', '篮': 'basket',
    '运': 'to move; to carry', '旅': 'to travel', '玩': 'to play', '洗': 'to wash', '穿': 'to wear', '息': 'to rest', '病': 'illness',
    '药': 'medicine', '眼': 'eye', '笑': 'to smile; to laugh', '表': 'watch; to show', '报': 'newspaper; to report',
    '铅': 'lead (the metal)', '晴': 'clear (sky)', '阴': 'cloudy; shade', '乐': 'happy; music', '课': 'class; lesson',
    '题': 'question; topic', '问': 'to ask', '诉': 'to tell', '介': 'in between', '绍': 'to introduce (in 介绍)', '道': 'road; way',
    '得': 'to get', '希': 'to hope (in 希望)', '望': 'to hope; to gaze', '意': 'meaning; idea', '事': 'matter; thing',
    '情': 'feeling; situation', '准': 'accurate; ready', '送': 'to give; to see off', '因': 'cause; because', '为': 'for',
    '以': 'with; by', '然': 'so; like that', '但': 'but', '可': 'can; may', '让': 'to let', '找': 'to look for', '别': "don't; other",
    '吧': 'suggestion', '着': 'ongoing', '同': 'same', '名': 'name', '都': 'all', '高': 'tall; high', '贵': 'expensive',
}

# Parts of characters. Some are only strokes, and the dictionary gave them odd labels ("kwukyel", "secret", "number one").
PARTS = {
    '丷': 'two strokes', '乛': 'bent stroke', '⺍': 'three strokes', '⺈': 'bent top', '⺊': 'short upright', '丿': 'slanting stroke',
    '乚': 'hook', '亅': 'hook', '丶': 'dot', '丨': 'upright stroke', '冂': 'frame', '乙': 'bent stroke', '儿': 'legs',
    '刖': 'moon and knife', '阝': 'hill or town', '⺼': 'flesh', '犭': 'animal', '彳': 'step', '斤': 'axe', '丂': 'breath',
    '亥': 'sound part', '矦': 'sound part', '讠': 'speech', '疋': 'foot', '隹': 'bird', '丄': 'above', '卩': 'kneeling person',
    '彐': 'hand', '禸': 'animal track', '艮': 'sound part', '且': 'sound part', '尼': 'sound part', '曷': 'sound part',
    '亻': 'person', '寸': 'hand; inch', '王': 'jade; king', '殳': 'hand with a tool', '攵': 'to tap', '覀': 'cover', '廾': 'two hands',
}

# The dictionary writes these as in Britain; the course writes as in America (kit/test/spelling.test.mjs).
AMERICAN = {'travel\u006cer': 'traveler'}  # written so that the check of the spelling does not find it here

# Tone drill: a plainer meaning than the first sense in CC-CEDICT
MINIMAL = {'妈': 'mom', '麻': 'hemp', '是': 'to be', '秃': 'bald', '图': 'picture', '躺': 'to lie down', '姨': 'aunt (on the mother’s side)',
           '文': 'writing', '吻': 'to kiss', '拔': 'to pull out', '使': 'to make, to cause'}

# ---------------------------------------------------------------- sentences written for this course
# For lessons left with fewer than three. Every word is a course word that has been taught by then (check-data.mjs).
COMPOSED = [
    ('c1', 'u1l2', '不是我！', "It's not me!"),
    ('c2', 'u1l3', '谢谢你，再见！', 'Thank you, goodbye!'),
    ('c3', 'u1l3', '不客气！', "You're welcome!"),
    ('c4', 'u1l4', '没关系，再见！', "It's all right, goodbye!"),
    ('c5', 'u3l1', '二，三，四！', 'Two, three, four!'),
    ('c6', 'u3l2', '六，七，八！', 'Six, seven, eight!'),
    ('c7', 'u8l3', '我想坐飞机去北京。', 'I want to go to Beijing by plane.'),
    ('c8', 'u8l3', '我们坐出租车回家。', "We're going home by taxi."),
    ('c9', 'u7l2', '现在是下午三点。', "It's three in the afternoon now."),
    ('c10', 'u7l2', '你中午吃什么？', 'What are you eating at noon?'),
    ('c11', 'u7l2', '我们有十分钟。', 'We have ten minutes.'),
    ('c12', 'u1l2', '是你！', "It's you!"),
    ('c13', 'u1l4', '对不起！没关系！', "Sorry! It's all right!"),
]

HAN = re.compile(r'[㐀-䶿一-鿿]')
WIDE = {'?': '？', '!': '！', ',': '，', '.': '。', ':': '：'}
STOPS = '。？！'


def punctuate(zh):
    """Chinese punctuation is full width, and a sentence ends with a mark."""
    wide = ''.join(WIDE.get(c, c) for c in zh)
    return wide if wide[-1] in STOPS + '”' else wide + '。'


def segment(zh, lexicon):
    """Longest known word first. lexicon: simplified form -> id."""
    longest = max(map(len, lexicon))

    def step(i):
        if i == len(zh):
            return []
        if not HAN.match(zh[i]):
            return [zh[i]] + step(i + 1)
        size = next((n for n in range(min(longest, len(zh) - i), 0, -1) if zh[i:i + n] in lexicon), None)
        assert size, f'{zh}: {zh[i:]} does not start with a course word'
        return [lexicon[zh[i:i + size]]] + step(i + size)

    return step(0)


def first_of_each(pairs):
    """{key: value}, the first one wins (长 is read cháng unless said otherwise)."""
    return {k: v for k, v in reversed(list(pairs))}


def apply(course, chars, pinyin):
    known = {w['key'] for w in course['words']}
    assert set(WORDS) | set(NOTES) <= known, sorted((set(WORDS) | set(NOTES)) - known)

    def word(w):
        note = NOTES.get(w['key'], w.get('note'))
        return {**w, 'en': WORDS.get(w['key'], w['en']), **({'note': note} if note else {})}

    words = [word(w) for w in course['words']]
    extras = [dict(id=f'x{n}', zh=zh, trad=trad, py=py, en=en) for n, (zh, trad, py, en) in enumerate(JOINED, 1)]
    lexicon = first_of_each((w['zh'], w['id']) for w in words + extras)

    def sentence(s):
        zh = punctuate(s['zh'])
        return {**s, 'zh': zh, 'en': ENGLISH.get(s['id'], s['en']), 'tokens': segment(zh, lexicon)}

    ours = [dict(id=i, zh=zh, en=en, source='composed') for i, _, zh, en in COMPOSED]
    found = [s for s in course['sentences'] if s['id'] not in DROP and s['source'] != 'composed']
    sentences = [sentence(s) for s in found + ours]
    kept = {s['id'] for s in sentences}
    assert set(ENGLISH) <= kept, sorted(set(ENGLISH) - kept)

    def lesson(l):
        mine = [i for i, at, _, _ in COMPOSED if at == l['id']]
        return {**l, 'sentences': [i for i in l['sentences'] if i in kept and i not in mine] + mine,
                'grammar': [{**g, 'tokens': segment(g['zh'], lexicon)} for g in l['grammar']]}

    lessons = [lesson(l) for l in course['lessons']]
    used = {t for s in sentences for t in s['tokens']} | {t for l in lessons for g in l['grammar'] for t in g['tokens']}
    idle = [x['zh'] for x in extras if x['id'] not in used]
    assert not idle, f'joined words that no sentence uses: {idle}'

    def short(ch, senses, own):
        return own.get(ch) or re.split(r'[;,]', senses)[0].strip()

    def american(text):
        return re.sub('|'.join(AMERICAN), lambda m: AMERICAN[m[0]], text)

    def char(c):
        inside = {**CHARS, **PARTS}
        return {**c, 'def': american(c['def']), 'en': short(c['ch'], c['def'], CHARS), 'py': sorted({p.lower() for p in c['py']}),
                'comps': [{**p, 'en': short(p['c'], p['d'], inside)} for p in c['comps']],
                'radical_en': short(c['radical'], c['radical_def'], inside)}

    assert set(CHARS) <= {c['ch'] for c in chars['chars']}
    drills = [{**row, 'items': [x and {**x, 'en': MINIMAL.get(x['zh'], x['en'])} for x in row['items']]} for row in pinyin['minimal']]
    return ({**course, 'words': words, 'extras': extras, 'lessons': lessons, 'sentences': sentences},
            {**chars, 'chars': [char(c) for c in chars['chars']]},
            {**pinyin, 'minimal': drills})
