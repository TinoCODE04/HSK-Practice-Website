"""Reproducible, AI-assisted curriculum drafts for the 2025/2026 syllabus.

The short declarations below are editorial content, not sentence templates. Source
groups retain every listed form; teaching topics deliberately combine related rows.
"""
import json
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
grammar = []

def g(level, category, title, pattern, zh, en, th, examples, error, compare, page):
    seq = 1 + sum(r['level'] == level for r in grammar)
    wrong, correct, explanation = error.split('|')
    grammar.append(dict(id=f'g{level}-{seq:03}', level=level, category=category,
        title=title, pattern=pattern, zh=zh, en=en, th=th,
        sourceItems=pattern.split('；'),
        examples=[dict(zip(('zh','en','th'), e.split('|'))) for e in examples.split('\n')],
        commonErrors=[dict(wrong=wrong,correct=correct,explanation=explanation)],
        compare=compare, relatedIds=[], source=dict(id='syllabus-2025',pdfPage=page,printedPage=page-2),
        quality=dict(status='authored-unreviewed',issues=['language-review-pending'])))

g(4,'词类·动词','敢：勇气与否定','敢+动词；不敢+动词',
'“敢”表示有勇气做某事，后接动词；“不敢”强调心理上的顾虑，不等于没有能力。',
'敢 marks courage or willingness to risk an action. 不敢 describes hesitation or fear rather than lack of ability.',
'敢 แสดงความกล้าทำสิ่งใด ตามด้วยคำกริยา ส่วน 不敢 เน้นความกลัวหรือความเกรงใจ ไม่ใช่ทำไม่ได้',
'''她第一次坐飞机，不敢往窗外看。|On her first flight, she was afraid to look out of the window.|เธอขึ้นเครื่องบินครั้งแรก จึงไม่กล้ามองออกนอกหน้าต่าง
有老师鼓励，我终于敢在全班面前发言了。|With my teacher's encouragement, I finally dared to speak in front of the class.|เมื่อครูให้กำลังใจ ในที่สุดฉันก็กล้าพูดต่อหน้าทั้งชั้น
这座桥太旧了，你敢开车过去吗？|This bridge is very old. Do you dare drive across it?|สะพานนี้เก่ามาก คุณกล้าขับรถข้ามไปไหม''',
'我敢游泳不了。|我不敢游泳。|表达害怕时说“不敢+动词”；“游不了”表达条件或能力限制。',
'敢侧重勇气；能侧重能力或条件；愿意侧重主观意愿。',306)
g(4,'词类·代词','范围与指示','各；各位；各种；任何；此',
'“各”分别指成员，“各位”礼貌称呼多人；“各种”强调种类。“任何”表示不限制对象，“此”多用于书面语。',
'各 distributes over members; 各位 addresses a group politely. 各种 means different kinds, 任何 leaves the choice unrestricted, and 此 is formal “this”.',
'各 หมายถึงแต่ละส่วน 各位 ใช้เรียกคนหลายคนอย่างสุภาพ 各种 เน้นหลากหลายชนิด 任何 ไม่จำกัดสิ่งใด และ 此 เป็นภาษาเขียน',
'''各位乘客，请带好自己的行李。|Passengers, please take all your belongings.|ผู้โดยสารทุกท่าน กรุณานำสัมภาระของตนไปให้ครบ
这家店出售各种口味的茶，任何人都可以试喝。|This shop sells tea in many flavors, and anyone may taste it.|ร้านนี้ขายชาหลากหลายรส ใครก็สามารถชิมได้
各小组周五交报告，此后不再接受修改。|Each group must submit its report on Friday; no revisions will be accepted after that.|แต่ละกลุ่มส่งรายงานวันศุกร์ หลังจากนั้นจะไม่รับการแก้ไข''',
'任何学生可以参加。|任何学生都可以参加。|“任何”表示无例外范围时，常与“都”呼应。',
'每强调逐一；各强调不同成员分别行动；此比这更正式。',306)
g(4,'词类·量词','物品与动作的量词','打、袋、棵、台、幅；脸、手、盒、屋子、桌子；场、顿、趟',
'量词要随名词或动作选择：打通常为十二件，棵用于植物，幅用于画；脸、手等可借来表示覆盖范围。场、顿、趟分别计算活动、饭或来回。',
'Choose a classifier by the object or event: 打 is a dozen, 棵 counts plants, 幅 counts paintings. Borrowed classifiers describe a surface or container; 场, 顿 and 趟 count events, meals and trips.',
'เลือกคำลักษณนามให้เหมาะกับสิ่งหรือกิจกรรม 打 คือหนึ่งโหล 棵 ใช้กับต้นไม้ 幅 ใช้กับภาพ ส่วน 场 顿 趟 นับงาน มื้ออาหาร และการเดินทาง',
'''他买了一打鸡蛋、两袋米，还订了一台冰箱。|He bought a dozen eggs and two bags of rice, and ordered a refrigerator.|เขาซื้อไข่หนึ่งโหล ข้าวสองถุง และสั่งตู้เย็นหนึ่งเครื่อง
孩子弄得一脸泥、一手水，桌上还有一盒颜料。|The child had mud all over his face and a wet hand; a box of paints was still on the table.|เด็กมีโคลนเต็มหน้าและน้ำเต็มมือ บนโต๊ะยังมีสีหนึ่งกล่อง
看完那场演出，我们吃了一顿饭，又去车站跑了一趟。|After the performance, we had a meal and made another trip to the station.|หลังดูการแสดงจบ พวกเรากินข้าวหนึ่งมื้อแล้วไปสถานีอีกรอบ''',
'我去了一顿北京。|我去了一趟北京。|“顿”计算饭或斥责等，“趟”计算出行。',
'一幅画、一棵树；一屋子人和一桌子菜强调充满某个空间，不是普通容器数量。',306)
g(4,'词类·副词','程度与感叹','十分；更加；稍；稍微；尤其；多么',
'十分表示程度高；更加必须有比较背景；稍、稍微表示程度低，常用于建议。尤其突出一部分，多么可引出感叹。',
'十分 expresses a high degree, 更加 increases it against a comparison, and 稍/稍微 soften the degree. 尤其 singles out an item; 多么 introduces an exclamation.',
'十分 เน้นระดับมาก 更加 ต้องมีบริบทเปรียบเทียบ 稍 หรือ 稍微 หมายถึงเล็กน้อย 尤其 เน้นบางส่วน และ 多么 ใช้แสดงความรู้สึก',
'''下过雨以后，山里的空气更加清新了。|After the rain, the mountain air became even fresher.|หลังฝนตก อากาศบนเขายิ่งสดชื่นขึ้น
汤稍微有点儿咸，请再加些水。|The soup is a little salty; please add some water.|ซุปเค็มไปนิดหน่อย กรุณาเติมน้ำอีกหน่อย
这里的夜景十分漂亮，尤其是河边，多么适合散步啊！|The night view is beautiful, especially by the river. What a lovely place for a walk!|วิวกลางคืนที่นี่สวยมาก โดยเฉพาะริมแม่น้ำ ช่างเหมาะกับการเดินเล่นจริง ๆ''',
'这件衣服稍微非常贵。|这件衣服稍微有点儿贵。|“稍微”与“非常”程度矛盾，可搭配“有点儿”。',
'尤其用于范围中的突出项；特别既可表示突出，也能直接表示程度高。',306)
g(4,'词类·副词','总量与限定范围','共；全；光；仅；仅仅；至少',
'共报告合计，全强调完整范围；光、仅、仅仅排除其他项目。至少给出下限，实际数量可能更高。',
'共 gives a total and 全 covers the whole set. 光, 仅 and 仅仅 restrict the scope. 至少 sets a lower bound, leaving higher amounts possible.',
'共 บอกยอดรวม 全 ครอบคลุมทั้งหมด 光 仅 และ 仅仅 จำกัดขอบเขตว่าเพียงเท่านั้น ส่วน 至少 บอกจำนวนขั้นต่ำซึ่งอาจมากกว่านี้ได้',
'''这次活动共来了四十人，座位全坐满了。|Forty people came to the event, and every seat was taken.|งานนี้มีคนมาทั้งหมดสี่สิบคน ที่นั่งเต็มทุกที่
光买门票就花了三百元，还没算车费。|The tickets alone cost 300 yuan, without transport.|แค่ค่าตั๋วก็สามร้อยหยวนแล้ว ยังไม่รวมค่าเดินทาง
这只是仅仅两页的摘要，读全文至少要一个小时。|This is only a two-page summary; reading the full text takes at least an hour.|นี่เป็นสรุปเพียงสองหน้า อ่านฉบับเต็มต้องใช้เวลาอย่างน้อยหนึ่งชั่วโมง''',
'至少只有五个人，也可能三个人。|至少有五个人，也可能更多。|“至少五个”不允许实际数量低于五。',
'仅/仅仅较书面，光较口语；至少是下限，至多是上限。',306)
g(4,'词类·副词','时间、原状与紧迫性','按时；从来；赶紧；赶快；已；忽然；将；将要；从；本来',
'按时强调不误期；从来概括过去到现在，否定常用从来没。已表已完成，将/将要表未来；忽然表突变，本来说明原状，赶紧/赶快催促。',
'按时 means on schedule; 从来 summarizes the past through now, often with 没. 已 marks completion, 将/将要 future events, 忽然 a sudden change, 本来 an original state, and 赶紧/赶快 urgency.',
'按时 คือทันตามเวลา 从来 มักใช้กับ 没 เพื่อบอกว่าไม่เคย 已 บอกการเสร็จแล้ว 将 บอกอนาคต 忽然 บอกความฉับพลัน 本来 บอกสภาพเดิม และ 赶紧 เร่งให้ทำ',
'''我从来没迟到过，今天也会按时到。|I have never been late, and I will arrive on time today too.|ฉันไม่เคยมาสาย วันนี้ก็จะมาทันเวลาเช่นกัน
会议将要开始，请赶快入座；资料已发到邮箱。|The meeting is about to start, so please take your seats; the documents have been emailed.|การประชุมกำลังจะเริ่ม กรุณานั่งโดยเร็ว เอกสารส่งทางอีเมลแล้ว
天忽然下起雨来，我们本来想走路，只好从车站坐车回家。|It suddenly began to rain. We had planned to walk, but had to take a bus home from the station.|ฝนตกขึ้นมาทันที เดิมเราจะเดิน จึงต้องขึ้นรถจากสถานีกลับบ้าน''',
'我从来没去北京了。|我从来没去过北京。|未曾有某种经历用“没+动词+过”，不能加表示新情况的“了”。',
'已比已经简洁、书面；将比要正式；本来可说明后来改变的计划。',306)
g(4,'词类·副词','重复与频率','重新；往往；偶尔；再次；老',
'重新指从头或换方式再做，再次强调又发生一次；往往是经常出现的规律，偶尔表示频率低，老带有说话人的不满或强调。',
'重新 means restarting or doing something in a new way; 再次 counts another occurrence. 往往 describes a recurring tendency, 偶尔 a rare event, and 老 often adds impatience.',
'重新 คือทำใหม่ตั้งแต่ต้นหรือเปลี่ยนวิธี 再次 คือเกิดอีกครั้ง 往往 เป็นแนวโน้มที่เกิดบ่อย 偶尔 คือเป็นครั้งคราว และ 老 มักมีน้ำเสียงรำคาญ',
'''文件丢了，我只好重新写一份。|The file was lost, so I had to write a new copy from scratch.|ไฟล์หาย ฉันจึงต้องเขียนใหม่อีกฉบับ
他平时很忙，只偶尔来喝茶，却往往聊到很晚。|He is usually busy and only drops in for tea occasionally, but often stays talking until late.|ปกติเขายุ่ง นาน ๆ มาดื่มชาที แต่มักคุยจนดึก
请别老打断我，让我再次把理由说清楚。|Please stop constantly interrupting me and let me explain my reasons again.|อย่าขัดฉันอยู่เรื่อย ให้ฉันอธิบายเหตุผลอีกครั้งให้ชัดเจน''',
'明天我往往去银行。|我周一往往去银行。|“往往”表达多次事件的规律，不用于单次未来计划。',
'重新强调过程重来；再次只说明次数增加。往往常包含条件或背景。',306)
g(4,'词类·副词','有意行动与相互关系','故意；互相；相互',
'故意说明行为是有意做出的，常用于负面行为；互相、相互表示两个或多个参与者彼此进行同类动作。',
'故意 identifies a deliberate action, often one viewed negatively. 互相 and 相互 describe reciprocal actions among two or more participants.',
'故意 บอกว่าจงใจทำ มักใช้กับพฤติกรรมที่ไม่ดี ส่วน 互相 และ 相互 แสดงว่าผู้ร่วมเหตุการณ์ทำสิ่งเดียวกันต่อกัน',
'''他故意把手机关了，想安静地休息一天。|He deliberately turned off his phone to rest quietly for a day.|เขาจงใจปิดโทรศัพท์เพื่อพักเงียบ ๆ หนึ่งวัน
同学们互相检查作业，发现了不少小错误。|The classmates checked one another's homework and found many small errors.|เพื่อนร่วมชั้นตรวจการบ้านให้กันและพบข้อผิดพลาดเล็ก ๆ หลายจุด
邻居之间相互照顾，老人就不会觉得孤单。|When neighbors look after one another, older people will not feel lonely.|เมื่อเพื่อนบ้านดูแลกัน ผู้สูงอายุก็จะไม่รู้สึกโดดเดี่ยว''',
'我互相帮助他。|我和他互相帮助。|互相要求两个以上的参与者，主语必须能表达双方。',
'相互稍正式；故意强调意图，特意通常强调为特定目的安排。',306)
g(4,'词类·副词','转折、推测与担忧','却；也许；恐怕',
'却放在主语后表示出乎预期的转折；也许表示不确定推测，恐怕常表达担忧，也可委婉提出不利判断。',
'却 follows the subject and marks an unexpected contrast. 也许 signals uncertainty; 恐怕 often conveys worry or softens an unfavorable prediction.',
'却 อยู่หลังประธานเพื่อแสดงสิ่งตรงข้ามกับที่คาด 也许 บอกการคาดเดาไม่แน่นอน และ 恐怕 มักแสดงความกังวลหรือบอกข่าวไม่ดีอย่างสุภาพ',
'''大家都穿了外套，他却只穿一件衬衫。|Everyone wore a coat, but he wore only a shirt.|ทุกคนใส่เสื้อคลุม แต่เขากลับใส่เพียงเสื้อเชิ้ต
她还没回复，也许正在开车。|She has not replied yet; perhaps she is driving.|เธอยังไม่ตอบ บางทีกำลังขับรถอยู่
现在才出发，恐怕赶不上最后一班车了。|If we leave only now, I am afraid we will miss the last bus.|เพิ่งออกตอนนี้ เกรงว่าจะไม่ทันรถเที่ยวสุดท้าย''',
'却他没有生气。|他却没有生气。|“却”一般放在主语后、谓语前。',
'但是可在分句开头；却通常在主语后。恐怕比也许更常带不利预期。',306)
g(4,'词类·副词','语气与预期','才4；就5；并1；还4；竟然；究竟；正好；到底；难道；千万；确实；只好；差（一）点儿',
'这组副词表达评价、强调或预期：并常与否定搭配；竟然表意外，究竟/到底追问，难道构成反问；千万常用于劝告，只好表示别无选择。才、就、还须结合语境辨义。',
'These adverbs position the speaker: 并 strengthens a negative, 竟然 marks surprise, 究竟/到底 press a question, 难道 asks rhetorically, 千万 urges caution, and 只好 signals no good alternative. 才/就/还 depend on context.',
'คำกลุ่มนี้แสดงท่าทีผู้พูด 并 เน้นประโยคปฏิเสธ 竟然 แสดงความประหลาดใจ 究竟 กับ 到底 ถามให้แน่ชัด 难道 ใช้ถามย้อน 千万 ใช้กำชับ และ 只好 หมายถึงจำต้องทำ',
'''他并不认识我，却竟然叫出了我的名字。|He did not know me, yet he unexpectedly called me by name.|เขาไม่ได้รู้จักฉัน แต่กลับเรียกชื่อฉันได้อย่างน่าประหลาด
你到底把钥匙放哪儿了？千万别再弄丢。|Where exactly did you put the keys? Be sure not to lose them again.|คุณเอากุญแจไว้ที่ไหนกันแน่ อย่าทำหายอีกเด็ดขาด
电梯正好坏了，我只好爬楼，差一点儿迟到。|The lift happened to be broken, so I had to take the stairs and almost arrived late.|ลิฟต์เสียพอดี ฉันจึงจำต้องขึ้นบันไดและเกือบมาสาย''',
'我并喜欢这个办法。|我并不喜欢这个办法。|“并”作加强语气的副词，通常与不、没等否定形式搭配。',
'竟然强调出乎意料；确实强调事实可靠；差点儿表示接近但通常未发生，否定搭配需看结果是否愿望。',306)
g(4,'词类·介词','时间地点与变化过程','自；当；由1；随着；等1',
'自、由可以引出起点；当引出事件发生的时间背景；随着引出同步变化，等引出后续行动的时间条件。注意介词短语不能单独替代完整谓语。',
'自 and 由 introduce starting points; 当 establishes a time frame, 随着 links concurrent changes, and 等 introduces a time condition for a later action.',
'自 และ 由 บอกจุดเริ่มต้น 当 ตั้งกรอบเวลา 随着 เชื่อมการเปลี่ยนแปลงที่ดำเนินไปพร้อมกัน และ 等 บอกเงื่อนไขด้านเวลาก่อนทำขั้นต่อไป',
'''自去年九月起，这条线路由南站开往机场。|Since last September, this route has run from South Station to the airport.|ตั้งแต่เดือนกันยายนปีก่อน เส้นทางนี้ออกจากสถานีใต้ไปสนามบิน
当我到达时，演出已经开始了。|When I arrived, the performance had already begun.|ตอนที่ฉันมาถึง การแสดงเริ่มแล้ว
随着气温升高，冰开始融化；等路干了，我们再出发。|As temperatures rise, the ice begins to melt; we will leave once the road is dry.|เมื่ออุณหภูมิสูงขึ้น น้ำแข็งเริ่มละลาย รอถนนแห้งแล้วค่อยออกเดินทาง''',
'随着下雨了，我们没去。|由于下雨了，我们没去。|“随着”表达同步发展；单纯说明原因用“由于”。',
'自较书面，从较通用；随着不只是“同时”，还强调发展关联。',306)
g(4,'词类·介词','施事、受事与依据','将；由2；叫；让；由于1；对于；与1；作为；按；按照',
'由引出负责者，将引出被处理对象；叫、让可引出被动施事。由于说明原因，对于/与引出对象或关系；作为说明身份，按/按照说明标准。',
'由 introduces the responsible agent; 将 introduces an affected object. 叫/让 may mark passive agents. 由于 gives a cause, 对于/与 an object or relation, 作为 a role, and 按/按照 a standard.',
'由 ระบุผู้รับผิดชอบ 将 นำกรรมที่ถูกจัดการ 叫 และ 让 ใช้ในประโยคถูกกระทำได้ 由于 บอกเหตุ 对于 และ 与 บอกสิ่งที่เกี่ยวข้อง 作为 บอกฐานะ และ 按照 บอกหลักเกณฑ์',
'''请将护照交给前台，这项手续由小王负责。|Please hand your passport to reception; Xiao Wang is responsible for this procedure.|กรุณาส่งหนังสือเดินทางให้ประชาสัมพันธ์ ขั้นตอนนี้เสี่ยวหวังรับผิดชอบ
由于航班延误，对于接下来的安排，我们还需要与客户商量。|Because the flight is delayed, we still need to discuss the next arrangements with the client.|เนื่องจากเที่ยวบินล่าช้า เราจึงต้องหารือกำหนดการต่อไปกับลูกค้า
作为组长，她按照规定分配任务，不按个人喜好决定。|As team leader, she assigns tasks according to the rules rather than personal preference.|ในฐานะหัวหน้าทีม เธอแบ่งงานตามระเบียบและไม่ตัดสินตามความชอบส่วนตัว''',
'作为我来说，这很难。|对于我来说，这很难。|“作为”后是身份；“对于……来说”表示评价角度。',
'将字句比把字句正式；由常有“由谁负责”的安排义。叫/让被动见被动句专题。',306)
g(4,'词类·连词','连接、补充与因果词','并2；而1；与2；此外；而2；既然；甚至；不过；并且；不光；不仅；另外；要是；因此；由于2；加上',
'并、与连接并列成分；而连接相对或承接内容。除此以外的补充用此外、另外、加上；因果、假设与递进词必须按上下句逻辑选择。',
'并 and 与 coordinate items, while 而 links contrastive or related clauses. 此外/另外/加上 add information. Choose causal, conditional and progressive conjunctions according to the relationship between clauses.',
'并 และ 与 เชื่อมส่วนที่เสมอกัน 而 เชื่อมความต่างหรือเรื่องต่อเนื่อง 此外 另外 加上 เพิ่มข้อมูล ส่วนคำเหตุผล สมมติ และเพิ่มระดับต้องเลือกตามตรรกะของข้อความ',
'''她整理并核对了数据，而我负责写结论。|She organized and checked the data, while I wrote the conclusion.|เธอจัดและตรวจข้อมูล ส่วนฉันรับผิดชอบเขียนข้อสรุป
附近有地铁，此外还有夜班公交，加上租金低，我决定住下。|There is a metro nearby and also a night bus; with the low rent, I decided to stay.|ใกล้ ๆ มีรถไฟใต้ดิน นอกจากนี้ยังมีรถเมล์กลางคืน ประกอบกับค่าเช่าถูก ฉันจึงตัดสินใจอยู่
要是设备坏了，请立即联系我，不过不要自己拆开。|If the equipment breaks, contact me immediately, but do not dismantle it yourself.|ถ้าอุปกรณ์เสีย กรุณาติดต่อฉันทันที แต่อย่าถอดเอง''',
'由于下雨，因此所以我们取消了。|由于下雨，我们取消了活动。|原因和结果标记不必堆叠，避免“因此所以”。',
'具体复句的关联位置与主语范围见复句专题；与较书面，和较口语。',306)
g(4,'词类·助词','列举、名词化与应答','等2；者；之；就是；啊；嗯',
'等放在列举后；者把动作或特征转成指人的名称；之用于正式修饰或固定词语。就是可加强肯定；啊、嗯表达感叹、应答，语调决定礼貌程度。',
'等 closes a non-exhaustive list; 者 names a person by an action or trait; 之 links formal modifiers. 就是 can reinforce identification, while 啊/嗯 express reaction or acknowledgment with intonation.',
'等 ปิดรายการที่ยังมีอย่างอื่น 者 เปลี่ยนลักษณะหรือการกระทำให้เป็นชื่อคน 之 ใช้เชื่อมในภาษาเขียน 就是 ยืนยัน และ 啊 หรือ 嗯 ใช้ตอบรับหรือแสดงความรู้สึกตามน้ำเสียง',
'''报名者需要准备护照、照片等材料。|Applicants need to prepare a passport, photographs and other documents.|ผู้สมัครต้องเตรียมหนังสือเดินทาง รูปถ่าย และเอกสารอื่น ๆ
成功之路没有捷径，这就是老师常说的话。|There is no shortcut on the road to success; that is what our teacher often says.|หนทางสู่ความสำเร็จไม่มีทางลัด นี่คือสิ่งที่ครูพูดเสมอ
“啊，原来你也住这儿！”“嗯，我上个月刚搬来。”|“Oh, so you live here too!” “Yes, I moved here last month.”|“อ้าว คุณก็อยู่ที่นี่เหมือนกัน!” “อืม เพิ่งย้ายมาเดือนก่อน”''',
'他是一位工作者的人。|他是一位工作者。|“者”已经把词语名词化，不再叠加“的人”。',
'等表示列举未尽；等等停顿感更强。之比的正式，不能机械替换所有的。',306)
g(4,'短语','数量修饰与四字格','数词+形容词+量词；一A一B；无A无B；有A有B',
'数量短语中可插入大小等形容词，如一大杯。四字格用紧凑的对称结构表达过程、完全否定或两种特征并存，通常应整体学习。',
'Size adjectives may enter number-classifier phrases, as in 一大杯. Four-character frames compactly express paired actions, complete absence or coexisting qualities and should be learned as units.',
'วลีบอกจำนวนแทรกคำคุณศัพท์ขนาดได้ เช่น 一大杯 ส่วนโครงสี่พยางค์ใช้ความสมมาตรบอกการทำเป็นขั้น ความไม่มีเลย หรือคุณสมบัติสองอย่าง ควรเรียนเป็นวลี',
'''跑完步，他一口气喝了一大杯水。|After running, he drank a large glass of water in one go.|หลังวิ่ง เขาดื่มน้ำแก้วใหญ่รวดเดียว
奶奶一字一句地读信，生怕漏掉什么。|Grandma read the letter word by word, afraid of missing anything.|คุณยายอ่านจดหมายทีละคำ กลัวพลาดข้อความใดไป
孩子们无忧无虑地玩着，院子里有说有笑。|The children played without a care, and the courtyard was full of talking and laughter.|เด็ก ๆ เล่นอย่างไร้กังวล ในลานมีทั้งเสียงคุยและหัวเราะ''',
'我买了一个大杯水。|我买了一大杯水。|表达一杯水且杯量大，形容词放在量词“杯”前。',
'一大杯水强调容量；一个大杯子强调杯子本身。四字格不能任意拼字。',306)
g(4,'固定短语','时间够不够与数量充足','来得及/来不及；有的是',
'来得及说明剩余时间足够完成动作；来不及相反。有的是表示数量充足，常有“不要担心缺少”的语气。',
'来得及 says there is enough time left to complete an action; 来不及 says there is not. 有的是 stresses an abundant supply, often reassuring the listener.',
'来得及 หมายถึงยังมีเวลาพอทำให้เสร็จ 来不及 คือไม่ทัน ส่วน 有的是 ย้ำว่ามีมากพอ มักใช้บอกว่าไม่ต้องกังวลว่าจะขาด',
'''离开车还有二十分钟，买早餐来得及。|There are twenty minutes before departure; we have time to buy breakfast.|เหลือยี่สิบนาทีก่อนรถออก ซื้ออาหารเช้าทัน
火已经烧起来了，来不及回房拿电脑。|The fire had already started, so there was no time to go back for the computer.|ไฟลุกขึ้นแล้ว จึงไม่ทันกลับเข้าห้องไปเอาคอมพิวเตอร์
别急着买，这家书店里有的是这种练习册。|Do not rush to buy one; this bookshop has plenty of these workbooks.|ไม่ต้องรีบซื้อ ร้านหนังสือนี้มีแบบฝึกหัดชนิดนี้เยอะแยะ''',
'我来及做饭。|我来得及做饭。|“来得及”是完整格式，不能省略“得”。',
'有时间只说明时间可用；来得及把剩余时间与某项动作的期限相比较。',306)
g(4,'固定短语','可能、低程度与释义','说不定；不怎么；就是说/这就是说',
'说不定提出尚不确定的可能性；不怎么委婉降低程度；就是说/这就是说把前文换一种说法或推出直接含义。',
'说不定 introduces an uncertain possibility; 不怎么 politely lowers the degree. 就是说/这就是说 restates an idea or spells out its direct implication.',
'说不定 เสนอความเป็นไปได้ที่ยังไม่แน่นอน 不怎么 ลดระดับอย่างนุ่มนวล และ 就是说 หรือ 这就是说 ใช้กล่าวใหม่หรืออธิบายความหมายที่ตามมา',
'''你去问问前台，说不定还有空房。|Ask reception; there may still be a vacant room.|ลองถามประชาสัมพันธ์ดู บางทีอาจยังมีห้องว่าง
这部电影我不怎么喜欢，节奏太慢了。|I do not particularly like this film; the pace is too slow.|ฉันไม่ค่อยชอบหนังเรื่องนี้ จังหวะช้าเกินไป
费用已经包含早餐，这就是说，你不用另外付钱。|Breakfast is included in the price; in other words, you need not pay extra.|ราคานี้รวมอาหารเช้าแล้ว หมายความว่าคุณไม่ต้องจ่ายเพิ่ม''',
'我不怎么非常喜欢。|我不怎么喜欢。|“不怎么”本身降低程度，不与“非常”叠用。',
'说不定比一定不确定；就是说常接解释，而因此常接事件结果。',306)
g(4,'固定格式','逐个比较与评价角度','一+量词+比+一+量词；在……方面；够……的；拿……来说',
'一量词比一量词表示同类对象程度逐渐增加。在……方面限定评价领域，拿……来说引出例子；够……的在口语中加强评价。',
'一…比一… shows increasing degrees across comparable items. 在…方面 sets the domain, 拿…来说 introduces an example, and 够…的 adds a strong colloquial assessment.',
'一…比一… บอกระดับที่เพิ่มในสิ่งชนิดเดียวกัน 在…方面 กำหนดด้านที่ประเมิน 拿…来说 ยกตัวอย่าง และ 够…的 เน้นความรู้สึกในภาษาพูด',
'''山路一段比一段陡，大家走得越来越慢。|Each stretch of the mountain path was steeper than the last, and everyone slowed down.|ทางขึ้นเขาแต่ละช่วงชันขึ้นเรื่อย ๆ ทุกคนจึงเดินช้าลง
在服务方面，这家小店做得够细心的。|In terms of service, this little shop is really attentive.|ในด้านบริการ ร้านเล็กนี้เอาใจใส่ดีทีเดียว
拿交通来说，新校区比老校区方便多了。|Take transport: the new campus is much more convenient than the old one.|ยกเรื่องการเดินทาง วิทยาเขตใหม่สะดวกกว่าเก่ามาก''',
'一天比一个月冷。|一天比一天冷。|该格式中的两端需用同一量词或同类单位逐次比较。',
'越来越描述趋势；一…比一…可强调多个成员依次超过前者。',307)
g(4,'固定格式','再也与无论如何都不','再也不/没……；怎么都/也+不/没……',
'再也不用于从现在起不再发生的决定或结果，再也没陈述某时以后未发生。怎么也/都不强调尝试各种办法仍无法实现。',
'再也不 marks a decision or state of never doing something again; 再也没 reports that it has not happened since a past point. 怎么也/都不 stresses failure despite every attempt.',
'再也不 ใช้บอกว่าจะไม่เกิดอีกต่อไป 再也没 บอกว่าไม่เกิดอีกตั้งแต่จุดหนึ่งในอดีต ส่วน 怎么也不 หรือ 怎么都不 ย้ำว่าลองอย่างไรก็ไม่สำเร็จ',
'''从那以后，我再也没见过那位船长。|I have never seen that captain again since then.|ตั้งแต่นั้นมา ฉันก็ไม่เคยพบกัปตันคนนั้นอีกเลย
这次吃亏以后，他决定再也不随便借钱给别人。|After this loss, he decided never to lend money casually again.|หลังเสียเปรียบครั้งนี้ เขาตัดสินใจว่าจะไม่ให้ใครยืมเงินง่าย ๆ อีก
这把旧锁怎么也打不开，我们只好找人来修。|We could not open the old lock however we tried, so we had to call someone to repair it.|แม่กุญแจเก่านี้เปิดอย่างไรก็ไม่ออก เราจึงต้องเรียกช่าง''',
'昨天以后我再也不见过他。|从昨天以后我再也没见过他。|报告过去到现在未发生的经历用“没见过”。',
'再不常有“如果还不”的紧迫义；再也不强调彻底终止。',307)
g(4,'固定格式','目的与能做多少就做多少','为了……而……；动词+一X是一X；（没）有什么（好）X的',
'为了……而……明确目的。动词一X是一X表示条件有限时尽量做一点；有什么好X的用反问否定必要性，没什么好X的直接表示无需如此。',
'为了…而… makes a purpose explicit. V一X是一X values whatever small amount can be achieved. 有什么好X的 rhetorically denies a reason to react, and 没什么好X的 states that denial.',
'为了…而… ระบุจุดประสงค์ V一X是一X บอกว่าทำได้เท่าไรก็เอาเท่านั้น 有什么好X的 ถามย้อนว่าไม่มีเหตุให้ทำ ส่วน 没什么好X的 บอกตรงว่าไม่จำเป็น',
'''为了照顾父母而换工作，她考虑了很久。|She thought for a long time before changing jobs to care for her parents.|เธอคิดอยู่นานก่อนเปลี่ยนงานเพื่อดูแลพ่อแม่
时间不多，单词能记一个是一个。|There is little time, so every word we can memorize counts.|เวลาไม่มาก จำศัพท์ได้สักคำก็ยังดี
只是一次练习，没什么好紧张的。|It is only a practice session; there is no need to be nervous.|เป็นแค่การฝึกครั้งหนึ่ง ไม่มีอะไรต้องตื่นเต้น''',
'为了休息而所以请假。|为了休息而请假。|“为了…而…”表达目的，不再添加“所以”。',
'为了引出行动目的；因为引出已存在的原因。“记一个是一个”含有有限条件下的取舍。',307)
g(4,'固定格式','区分、必须与让步接受','X是X，Y是Y；X也得X，不X也得X；X就X（点儿）吧；X是X',
'X是X，Y是Y要求分清两件事；X也得X强调没有选择。X就X吧表示接受不理想条件；X是X可先承认事实，后面再提出保留意见。',
'X是X，Y是Y separates two matters. X也得X removes a choice. X就X吧 accepts an imperfect situation, while X是X can concede a fact before a reservation.',
'X是X，Y是Y แยกสองเรื่องให้ชัด X也得X ย้ำว่าไม่มีทางเลือก X就X吧 ยอมรับสภาพที่ไม่ดีนัก และ X是X ยอมรับข้อเท็จจริงก่อนแสดงข้อสงวน',
'''工作是工作，朋友是朋友，不能因为认识就不检查。|Work is work and friendship is friendship; knowing someone is no reason to skip checks.|งานก็คืองาน เพื่อนก็คือเพื่อน จะละการตรวจเพราะรู้จักกันไม่ได้
合同今天到期，签也得签，不签也得签，你得把决定说清楚。|The contract expires today; you are being pressed to sign, and you need to state your decision clearly.|สัญญาหมดวันนี้ เขาบังคับว่าจะเซ็นหรือไม่ก็ต้องเซ็น คุณต้องแจ้งการตัดสินใจให้ชัด
远就远点儿吧，房子好是好，就是交通不太方便。|Let it be a little far. The house is good, though transport is inconvenient.|ไกลหน่อยก็ยอม บ้านดีน่ะดี แต่การเดินทางไม่ค่อยสะดวก''',
'远就远点儿但是。|远就远点儿吧。|让步接受格式常以“吧”收束；转折需另起完整分句。',
'“X也得X”常有强迫语气，使用时注意关系和场合；“X是X”本身不代表完全赞同。',307)
g(4,'固定格式','口语中的指令与反应','X就是了；还X呢；你X你的吧；让/叫你X你就X；说什么/怎么（着）也得X',
'这些格式用于互动：就是了给出简化建议；还X呢可反驳预设；你X你的吧让对方继续；让你X你就X催促服从；说什么也得表示坚定要求。',
'These conversational frames give a simple instruction (就是了), reject an assumption (还X呢), let someone continue independently (你X你的吧), demand compliance, or insist that something must happen.',
'โครงเหล่านี้ใช้ในบทสนทนา 就是了 ให้คำแนะนำง่าย ๆ 还X呢 โต้ความคาดหมาย 你X你的吧 ให้ทำต่อไป ส่วน 让你X你就X และ 说什么也得 เน้นให้ทำตามหรือจำเป็นต้องทำ',
'''不会操作就问工作人员就是了，别自己乱按。|If you cannot operate it, just ask a staff member; do not press buttons at random.|ใช้ไม่เป็นก็ถามเจ้าหน้าที่ได้เลย อย่ากดสุ่มเอง
还看电影呢！报告到现在都没写完。|A film? You have not even finished the report yet!|ยังจะดูหนังอีกหรือ รายงานยังเขียนไม่เสร็จเลย
你忙你的吧，我说什么也得先把孩子接回来。|You carry on with your work; whatever happens, I must pick up my child first.|คุณทำงานของคุณต่อเถอะ ไม่ว่าอย่างไรฉันต้องไปรับลูกก่อน''',
'你忙你的了吧我。|你忙你的吧，我自己去。|“你X你的吧”是整体格式，后续行动应另起分句。',
'命令式“让你…你就…”可能显得不耐烦；礼貌建议可改为“请先…”。',307)
g(4,'句子成分·补语','极高程度与可实现性','形容词/心理动词+死了/厉害；动词+得/不+了',
'死了、得厉害表示程度很高，口语中常夸张；得了/不了判断动作在现实条件下能否完成。“了”在可能补语中读liǎo。',
'死了 and 得厉害 intensify a state, often hyperbolically. 得了/不了 evaluate whether an action can be accomplished under real conditions; this 了 is pronounced liǎo.',
'死了 และ 得厉害 เน้นระดับสูงมาก มักเป็นการพูดเกินจริงในภาษาพูด ส่วน 得了 หรือ 不了 ประเมินว่าทำได้หรือไม่ตามสภาพจริง โดย 了 อ่านว่า liǎo',
'''背着这么重的包走山路，真累死了。|Walking the mountain path with such a heavy bag is exhausting.|แบกกระเป๋าหนักขนาดนี้เดินขึ้นเขา เหนื่อยแทบตาย
他咳嗽得厉害，今天去不了学校。|He is coughing badly and cannot go to school today.|เขาไอหนัก วันนี้ไปโรงเรียนไม่ได้
这么多菜我们吃得了吗？先留一半吧。|Can we finish all this food? Let us set half aside first.|อาหารมากขนาดนี้เราจะกินหมดหรือ เก็บไว้ครึ่งหนึ่งก่อนเถอะ''',
'我今天去了不了。|我今天去不了。|可能补语直接接在动词后；不能在动词与补语中插完成体“了”。',
'做不了表示做不到；没做表示实际没有做。死了不宜用于所有正式书面评价。',307)
g(4,'句类','反问中的肯定与否定','难道……吗？；由疑问代词构成的反问句',
'反问借疑问形式表达强烈判断，通常不需要对方提供信息。难道……吗常挑战某种看法；谁、怎么、什么也可表达“没有人”“不可能”等。',
'Rhetorical questions use a question form to assert a strong judgment rather than request information. 难道…吗 challenges an assumption; 谁/怎么/什么 can imply nobody or impossibility.',
'คำถามย้อนใช้รูปคำถามเพื่อยืนยันความเห็นอย่างหนักแน่น ไม่ได้ต้องการข้อมูลจริง 难道…吗 ท้าทายข้อสมมติ ส่วน 谁 怎么 什么 อาจสื่อว่าไม่มีใครหรือเป็นไปไม่ได้',
'''大家都在等你，难道你不知道开会时间吗？|Everyone is waiting for you. Surely you know the meeting time?|ทุกคนรอคุณอยู่ คุณไม่รู้เวลาประชุมเลยหรือ
这么重要的事，谁会忘记呢？|Who would forget something so important?|เรื่องสำคัญขนาดนี้ ใครจะลืมได้ล่ะ
路都封了，我们怎么过去？|The road is closed; how could we possibly get through?|ถนนปิดหมดแล้ว เราจะผ่านไปได้อย่างไร''',
'难道他不来。|难道他不来吗？|使用完整的反问语气时配合问号，常用“吗”收尾。',
'真正疑问需要新信息；反问的答案通常由语境确定，听力中要还原其实际态度。',307)
g(4,'特殊句型','把字句：处理过程与结果','主语+把+宾语+动词（+一/了）+动词；主语+把+宾语+动词+了；主语+把+宾语+动词+动量补语/时量补语；主语+把+宾语+状语+动词',
'把字句把已知或确定的受事放在动词前，说明如何处理以及造成的结果。谓语通常不只是孤立单音动词；否定、能愿动词一般在把前。',
'A 把 sentence foregrounds a definite affected object and explains its treatment or result. The predicate normally contains more than a bare monosyllabic verb; negation and modals generally precede 把.',
'ประโยค 把 นำสิ่งที่รู้ชัดและได้รับผลไว้หน้ากริยา เพื่อบอกการจัดการหรือผลที่เกิด กริยามักต้องมีส่วนขยาย และคำปฏิเสธหรือกริยาช่วยมักอยู่หน้า 把',
'''请把文件检查一下再发给客户。|Please check the document before sending it to the client.|กรุณาตรวจเอกสารก่อนส่งให้ลูกค้า
他把我等了半个小时才买到的票弄丢了。|He lost the ticket that I had queued half an hour to buy.|เขาทำตั๋วที่ฉันรอซื้อครึ่งชั่วโมงหาย
我把这篇文章认真读了两遍。|I read this article carefully twice.|ฉันอ่านบทความนี้อย่างละเอียดสองรอบ''',
'我把看这本书。|我把这本书看完了。|把后先放受事宾语，动词后说明结果等。',
'普通动宾句可只介绍动作；把字句强调已知对象受到的处理或影响。',307)
g(4,'特殊句型','被动与兼语','主语+叫/让+宾语+动词+其他成分；主语+表扬/批评+宾语1+动词+宾语2；主语+收/选+宾语1+做/当/为+宾语2；主语+使/让+人称代词+动词短语',
'叫/让可表示被动，也可表示使令，要看主语是否承受后续动作。兼语句中第一个宾语同时是后面动作的主语，可表达评价、选任或致使。',
'叫/让 may mark a passive or a causative; determine whether the first subject receives the action. In pivotal sentences the first object also acts as the next verb’s subject, enabling evaluation, appointment or causation.',
'叫 และ 让 ใช้ได้ทั้งถูกกระทำและสั่งให้ทำ ต้องดูประธานรับผลหรือเป็นผู้สั่ง ในประโยค兼语 กรรมตัวแรกเป็นประธานของกริยาต่อไปด้วย ใช้ประเมิน แต่งตั้ง หรือก่อผล',
'''我的自行车让弟弟骑走了。|My younger brother rode away on my bicycle.|จักรยานของฉันถูกน้องชายขี่ไปแล้ว
老师表扬她主动帮助新同学。|The teacher praised her for taking the initiative to help new classmates.|ครูชมเธอที่อาสาช่วยเพื่อนใหม่
大家选小林当班长，这个结果让他很意外。|Everyone elected Xiao Lin class monitor, which surprised him.|ทุกคนเลือกเสี่ยวหลินเป็นหัวหน้าห้อง ผลนี้ทำให้เขาประหลาดใจ''',
'我的包让丢了。|我的包让人拿走了。|“叫/让”被动句通常要有施事宾语；未知施事可说“让人…”。',
'让他失望是致使；钱包让他拿走了是被动。识别“他”与前后动作的关系。',307)
g(4,'特殊句型','比较与双重否定','A不如B（+形容词）；跟……相比；用双重否定表示强调',
'不如表示A在某标准上低于B；跟……相比先设比较基准。双重否定通过两次否定得到肯定或必须的含义，例如不能不、没有人不。',
'不如 ranks A below B on a standard; 跟…相比 establishes the comparison baseline. Double negatives create an affirmative or necessary meaning, as in 不能不 and 没有人不.',
'不如 บอกว่า A ด้อยกว่า B ในเกณฑ์หนึ่ง 跟…相比 วางฐานเปรียบเทียบ ส่วนการปฏิเสธสองชั้นให้ความหมายยืนยันหรือจำเป็น เช่น 不能不 และ 没有人不',
'''这条路虽然短，安全程度却不如大路。|This road is shorter, but it is less safe than the main road.|ถนนนี้แม้สั้น แต่ความปลอดภัยสู้ถนนใหญ่ไม่ได้
跟去年相比，今年的游客少了一些。|Compared with last year, there are slightly fewer tourists this year.|เทียบกับปีก่อน ปีนี้นักท่องเที่ยวลดลงเล็กน้อย
看到大家这么努力，我不能不感动。|Seeing everyone work so hard, I cannot help being moved.|เห็นทุกคนพยายามขนาดนี้ ฉันจะไม่ซาบซึ้งไม่ได้''',
'我不如他更高。|我不如他高。|“不如”已经表示比较，通常不再加“更”。',
'不比他高只否定更高，可能一样高；不如他高明确较低。不能不比一般肯定更强调。',308)
g(4,'复句·并列承接','并列内容与先后步骤','不是……，而是……；既……，又/也……；一方面……，另一方面……；首先……，其次……；首先……，然后……；……，于是……',
'不是……而是纠正判断；既……又与一方面……另一方面并列两项。首先其次列出要点，首先然后表示顺序，于是连接前事引发的后续行动。',
'不是…而是 corrects a claim. 既…又 and 一方面…另一方面 pair two aspects. 首先/其次 list points, 首先/然后 order steps, and 于是 introduces an action prompted by what happened before.',
'不是…而是 แก้ความเข้าใจ 既…又 กับ 一方面…另一方面 วางสองด้านคู่กัน 首先其次 แจกแจงประเด็น 首先然后 บอกลำดับ และ 于是 เชื่อมการกระทำที่ตามเหตุการณ์',
'''他不是不愿意帮忙，而是今天要上夜班。|He is not unwilling to help; he has to work the night shift today.|เขาไม่ได้ไม่อยากช่วย แต่วันนี้ต้องทำกะกลางคืน
这间屋子既安静又明亮，一方面适合阅读，另一方面也方便画画。|This room is quiet and bright, making it suitable for both reading and drawing.|ห้องนี้ทั้งเงียบและสว่าง ด้านหนึ่งเหมาะอ่านหนังสือ อีกด้านก็สะดวกวาดภาพ
首先核对姓名，然后签字；他发现姓名有误，于是联系了前台。|First check the name, then sign. He found an error in the name and therefore contacted reception.|ตรวจชื่อก่อนแล้วเซ็น เขาพบว่าชื่อผิดจึงติดต่อประชาสัมพันธ์''',
'他既很忙，但是很快乐。|他既很忙，又很快乐。|“既”引出并列项目，与又、也等呼应。',
'其次可列理由，不必有时间先后；然后主要表达事件先后。',308)
g(4,'复句·递进选择','增加程度与二选一','……，甚至……；不仅/不光……，还/而且……；……，并且……；连……也/都……，……更……；不是……，就是……',
'递进把后项放在更高或更意外的层级。不同主语时，不仅通常放在第一主语前。“不是……就是……”表示两种可能之一，不等于纠正前项的不是……而是。',
'Progressive clauses make the second item stronger or more surprising. With different subjects, 不仅 usually precedes the first subject. 不是…就是 offers two possibilities rather than correcting one with another.',
'ประโยคเพิ่มระดับทำให้ส่วนหลังมากกว่าหรือน่าประหลาดกว่า ถ้าประธานต่างกัน 不仅 มักอยู่หน้าประธานแรก ส่วน 不是…就是 หมายถึงหนึ่งในสองอย่าง ไม่ใช่แก้ความเข้าใจ',
'''她不光会修电脑，而且能自己写程序。|She not only repairs computers but can also write programs herself.|เธอไม่เพียงซ่อมคอมพิวเตอร์ได้ แต่ยังเขียนโปรแกรมเองได้
连老师都觉得这道题难，我们就更不用说了。|Even the teacher finds this question hard, let alone us.|แม้แต่ครูยังเห็นว่าโจทย์นี้ยาก พวกเรายิ่งไม่ต้องพูดถึง
这几天他不是在图书馆，就是在实验室，甚至周末也不休息。|These days he is either at the library or the lab, and does not even rest on weekends.|ช่วงนี้เขาอยู่ห้องสมุดไม่ก็ห้องทดลอง แม้สุดสัปดาห์ก็ยังไม่พัก''',
'我不仅参加，他也参加。|不仅我参加，他也参加。|两个分句主语不同时，不仅通常放在第一主语前。',
'不是A就是B是选择；不是A而是B是否定A、肯定B。甚至比并且更有程度递增。',308)
g(4,'复句·转折','承认事实后提出限制','尽管……，但是/可是……；……，然而……；……，不过……；……X是X，就是/不过……',
'尽管先承认事实，再用但是/可是说明不符合常规预期的结果。然而较书面，不过较轻；X是X先让步，后面常指出缺点或限制。',
'尽管 concedes an actual fact before an unexpected result introduced by 但是/可是. 然而 is formal; 不过 is milder. X是X acknowledges a quality before qualifying it.',
'尽管 ยอมรับข้อเท็จจริงก่อนผลที่สวนความคาดหมาย 用 但是 หรือ 可是 然而 เป็นภาษาเขียน 不过 เบากว่า และ X是X ยอมรับคุณสมบัติก่อนบอกข้อจำกัด',
'''尽管风很大，船还是按时离开了码头。|Although the wind was strong, the boat left the pier on time.|แม้ลมแรง เรือก็ยังออกจากท่าตรงเวลา
材料准备得很充分，然而讨论中仍出现了新问题。|The materials were well prepared; however, new questions still arose in the discussion.|เตรียมเอกสารมาพร้อมมาก อย่างไรก็ตามยังเกิดปัญหาใหม่ในการหารือ
这双鞋舒服是舒服，不过颜色太浅，不耐脏。|These shoes are comfortable, but their pale color shows dirt easily.|รองเท้าคู่นี้สบายก็จริง แต่สีอ่อนไปจึงเปื้อนง่าย''',
'尽管明天下雨，我就不去。|要是明天下雨，我就不去。|预测条件用要是；尽管一般承认已经成立的事实。',
'尽管让步于事实；即使让步于假设。考试中应先确定前项是否已发生。',308)
g(4,'复句·假设条件','条件、结果与例外','……，否则……；要是……，就……；要是……，（就）……，否则……；不管……，都/也……；无论……，都/也……',
'要是提出条件，就引出结果，否则引出不满足条件时的后果。不管/无论用疑问词或并列选项表示任意条件，后面都/也表结果不变。',
'要是 states a condition, 就 its result, and 否则 the consequence if it is not met. 不管/无论 combine with question words or alternatives, followed by 都/也 to keep the result constant.',
'要是 ตั้งเงื่อนไข 就 บอกผล 否则 บอกผลเมื่อไม่ทำตาม ส่วน 不管 และ 无论 ใช้กับคำถามหรือทางเลือก แล้วใช้ 都 หรือ 也 บอกว่าผลไม่เปลี่ยน',
'''要是你周六有空，就帮我搬家，否则我得请搬家公司。|If you are free Saturday, help me move; otherwise I will need a moving company.|ถ้าคุณว่างวันเสาร์ ช่วยฉันย้ายบ้านหน่อย ไม่เช่นนั้นต้องจ้างบริษัท
不管你选哪条路线，都要先查看天气。|Whichever route you choose, check the weather first.|ไม่ว่าจะเลือกเส้นทางไหน ต้องตรวจอากาศก่อน
无论坐火车还是坐飞机，我们都能在晚上到。|Whether we take the train or a plane, we can arrive in the evening.|ไม่ว่านั่งรถไฟหรือเครื่องบิน เราก็ถึงตอนเย็นได้''',
'无论下雨，都去。|无论下不下雨，都去。|无论后需表达任意选择，可用正反问式“下不下雨”。',
'要是限制在一个条件；无论覆盖所有相关条件。否则的结果通常不利。',308)
g(4,'复句·因果目的让步','由理由到目标或坚持','既然……，就……；（由于）……，因此……；……，好……；即使……，也……；就是……，也……；无标记紧缩复句；不……也……',
'既然用已知事实作推论前提；由于因此说明因果。好可引出目的。即使/就是引出极端假设，后面也表坚持；紧缩句省略关联词，仍需从语义辨清关系。',
'既然 uses an accepted fact as a premise; 由于/因此 express cause and consequence. 好 can state a purpose. 即使/就是 introduce an extreme hypothetical condition followed by 也; compressed clauses leave relations implicit.',
'既然 ใช้ข้อเท็จจริงที่ยอมรับแล้วเป็นเหตุอนุมาน 由于因此 บอกเหตุและผล 好 บอกเป้าหมาย 即使 หรือ 就是 ตั้งสมมติฐานสุดขั้วแล้วใช้ 也 ยืนยันผล ส่วนประโยคย่ออาจไม่มีคำเชื่อม',
'''既然车已经修好了，我们就早点出发吧。|Since the car is repaired, let us leave early.|ในเมื่อซ่อมรถเสร็จแล้ว เราออกเดินทางเร็วหน่อยเถอะ
把地址写清楚，好让司机找到入口。|Write the address clearly so the driver can find the entrance.|เขียนที่อยู่ให้ชัด เพื่อให้คนขับหาทางเข้าเจอ
即使只有一个听众，我也会认真讲；不提醒他，他也记得时间。|Even with just one listener, I will speak carefully; he remembers the time even without a reminder.|แม้มีผู้ฟังคนเดียว ฉันก็จะพูดอย่างตั้งใจ ถึงไม่เตือนเขาก็จำเวลาได้''',
'既然明天可能下雨，就取消吧。|要是明天下雨，就取消吧。|仅是假设可能时用要是；既然把前项当作已知或已接受的依据。',
'为了常在动作前说明目的，好常在动作后引出预期效果；紧缩并不意味着可以随意省略逻辑。',308)
g(4,'特殊表达','概数、小数与倍数','数词+来+量词；大约；左右；前后；小数；分数；百分数；倍数',
'十来个人等形式表示概数；大约在数量前，左右/前后常在后，避免重复。小数读点，分数读分母在前；百分数与增加到几倍、增加了几倍需区分。',
'十来个人 expresses an approximate count. 大约 precedes a number; 左右/前后 usually follow it. Decimals use 点; fractions name the denominator first. Distinguish an amount reaching a multiple from increasing by that multiple.',
'十来个人 ใช้บอกจำนวนประมาณ 大约 อยู่หน้าจำนวน ส่วน 左右 หรือ 前后 มักอยู่หลัง ทศนิยมอ่าน 点 เศษส่วนอ่านตัวส่วนก่อน และต้องแยกเพิ่มเป็นกี่เท่ากับเพิ่มขึ้นอีกกี่เท่า',
'''教室里有二十来个人，会议大约九点开始。|There are about twenty people in the classroom, and the meeting starts around nine.|ในห้องมีคนราวยี่สิบคน การประชุมเริ่มประมาณเก้าโมง
三分之一的学生住校，比例约为百分之三十三点三。|One third of the students board, a proportion of about 33.3 percent.|นักเรียนหนึ่งในสามอยู่หอ คิดเป็นร้อยละสามสิบสามจุดสามโดยประมาณ
产量从一百件增加到两百件，增加了一倍。|Output rose from 100 to 200 items, an increase of one hundred percent.|ผลผลิตเพิ่มจากหนึ่งร้อยเป็นสองร้อยชิ้น คือเพิ่มขึ้นอีกหนึ่งเท่า''',
'大约三十个人左右。|大约三十个人。|大约与左右意思重复，通常只保留一种概数标记。',
'增加到两倍是原来的两倍；增加了两倍通常是原来的三倍。写作中最好补出原数和现数。',308)

g(5,'语素','名词后缀“头”','—头',
'后缀“头”可构成石头、木头等名词，也可表示某事值得做或某种感觉，如看头、甜头；并非所有动词都能加头。',
'The suffix 头 forms nouns such as 石头 and can name an attractive quality, prospect or benefit, as in 看头 and 甜头. Its combinations are lexical rather than freely productive.',
'ปัจจัยท้าย 头 สร้างคำนาม เช่น 石头 และบอกสิ่งที่น่าสนใจหรือประโยชน์ เช่น 看头 甜头 แต่ไม่ใช่ว่าจะเติมหลังกริยาใดก็ได้',
'''这块石头表面很光滑，像是被水冲过。|This stone has a smooth surface, as if water has worn it down.|หินก้อนนี้ผิวเรียบมาก ราวกับถูกน้ำกัดเซาะ
比赛双方实力接近，决赛很有看头。|The teams are evenly matched, so the final promises to be exciting.|สองทีมฝีมือสูสีกัน รอบชิงจึงน่าดูมาก
尝到早起的甜头后，他每天都坚持晨跑。|After experiencing the benefits of rising early, he kept up his morning runs.|เมื่อได้ประโยชน์จากการตื่นเช้า เขาก็วิ่งทุกเช้าอย่างต่อเนื่อง''',
'这个故事很有读头。|这个故事很有看头。|带“头”的词语常已固定，不能任意给所有动词添加。',
'后缀头通常轻读；表示身体部位或首领的“头”有独立词义。',309)
g(5,'词类·代词','彼此、如此与本','彼此；如此；本',
'彼此强调双方或多方互相，也可作礼貌回应；如此回指某种方式或程度。本在书面语中指说话者所属或当前这一个单位、时期。',
'彼此 refers reciprocally to participants and can return a compliment. 如此 points back to a manner or degree. 本 formally identifies the current or one’s own institution, period or document.',
'彼此 หมายถึงกันและกันและใช้ตอบคำชมได้ 如此 อ้างถึงวิธีหรือระดับที่กล่าวแล้ว ส่วน 本 เป็นภาษาเขียนหมายถึงหน่วยงาน ช่วงเวลา หรือเอกสารฉบับนี้',
'''两个人住得近，却一直不知道彼此的姓名。|They lived close by but never knew each other's names.|ทั้งสองอยู่ใกล้กัน แต่ไม่เคยรู้ชื่อกันเลย
他准备得如此认真，难怪回答得很流利。|He prepared so carefully that it is no surprise he answered fluently.|เขาเตรียมตัวจริงจังขนาดนี้ จึงไม่แปลกที่ตอบได้คล่อง
本校学生凭学生证可以免费进入展馆。|Students of this school may enter the exhibition hall free with their student card.|นักเรียนของโรงเรียนนี้ใช้บัตรนักเรียนเข้าหอนิทรรศการได้ฟรี''',
'我很彼此了解他。|我们很了解彼此。|彼此表示双方，不能只用单数主语再机械叠加他。',
'如此比这样书面；本校含当前机构视角，该校一般指前文提到的另一学校。',309)
g(5,'词类·量词','细分名量与“看一眼”','册、朵、届、颗、匹、行、架、群、支、根、批、束、副、集、周；眼',
'这些量词区分书册、花、届次、颗粒、马匹、行列、机器、人群、细长物、成批物与成套物。眼作动量词常和看搭配，表示短暂看一次。',
'These classifiers distinguish volumes, blossoms, sessions, small round objects, horses, rows, machines, groups, slender items, batches and sets. The action classifier 眼 typically accompanies 看 for a quick look.',
'ลักษณนามกลุ่มนี้แยกเล่ม ดอก ครั้งที่จัด เม็ด ม้า แถว เครื่อง กลุ่ม ของยาว ชุด และล็อต ส่วน 眼 เป็นลักษณนามการกระทำ มักใช้กับ 看 หมายถึงมองแวบหนึ่ง',
'''书架上有三册诗集，旁边放着一束花。|There are three volumes of poetry on the shelf, with a bouquet beside them.|บนชั้นมีรวมบทกวีสามเล่ม ข้าง ๆ มีดอกไม้หนึ่งช่อ
第十届比赛中，一群学生用一根线测量了一匹马的身高。|At the tenth competition, a group of students used a string to measure a horse's height.|ในการแข่งขันครั้งที่สิบ นักเรียนกลุ่มหนึ่งใช้เชือกเส้นหนึ่งวัดความสูงม้าหนึ่งตัว
他看了一眼那副眼镜，又去检查这批产品的说明。|He glanced at the pair of glasses, then checked the instructions for the batch of products.|เขามองแว่นตาคู่นั้นแวบหนึ่ง แล้วไปตรวจคำอธิบายสินค้าล็อตนี้''',
'一颗花开了。|一朵花开了。|花通常用朵；颗用于小而圆的物体，如颗粒、星星。',
'支与根都可用于细长物，但依惯例有区别，如一支笔、一根绳；副用于成对或成套物。',309)
g(5,'词类·副词','程度及程度过量','过于；相当；较1；可2；格外；极其',
'过于表示超过适当限度，相当/极其表示程度高，较表示比较程度，格外强调超出一般，可在口语中可加强感叹。',
'过于 marks an excessive degree, 相当/极其 a high degree, 较 a comparative degree, and 格外 something beyond the usual level. Colloquial 可 can intensify an assessment.',
'过于 บอกว่ามากเกินเหมาะสม 相当 และ 极其 ระดับสูง 较 ใช้เปรียบเทียบ 格外 เน้นเป็นพิเศษ ส่วน 可 ในภาษาพูดช่วยเน้นความรู้สึก',
'''计划过于理想，忽略了实际需要的时间。|The plan is overly idealistic and overlooks the time actually needed.|แผนอุดมคติเกินไปและมองข้ามเวลาที่ต้องใช้จริง
山里的夜晚相当冷，雨后尤其显得格外安静。|Mountain nights are quite cold, and after rain they are particularly quiet.|กลางคืนบนเขาค่อนข้างหนาว และหลังฝนยิ่งเงียบเป็นพิเศษ
这项任务极其重要，可不能马虎，先选择较稳妥的办法。|This task is extremely important, so do not be careless; choose a relatively reliable method first.|งานนี้สำคัญอย่างยิ่ง จะประมาทไม่ได้ ให้เลือกวิธีที่ค่อนข้างมั่นคงก่อน''',
'这个解释过于好。|这个解释相当好。|过于通常表达超过合适限度，单纯称赞不用过于好。',
'过于比太更书面且带过量评价；较为也是比较程度，六级进一步学习。',309)
g(5,'词类·副词','持续、过去与将来','时刻；曾经；立刻；连忙；始终；早已；即将；急忙；渐渐；尽快；早晚',
'曾经、早已标记过去；即将标记临近未来，早晚表示迟早。始终/时刻强调持续；立刻/连忙/急忙强调反应快，渐渐标记渐变，尽快要求尽早完成。',
'曾经/早已 locate events in the past, 即将 in the near future, and 早晚 an eventual outcome. 始终/时刻 stress continuity; 立刻/连忙/急忙 quick response, 渐渐 gradual change, and 尽快 timely completion.',
'曾经 กับ 早已 บอกอดีต 即将 อนาคตใกล้ 早晚 คือไม่ช้าก็เร็ว 始终 กับ 时刻 เน้นต่อเนื่อง 立刻 连忙 急忙 เน้นรีบตอบสนอง 渐渐 ค่อย ๆ เปลี่ยน และ 尽快 ให้เสร็จโดยเร็ว',
'''我曾经在这里工作过，但工厂早已搬走了。|I once worked here, but the factory moved away long ago.|ฉันเคยทำงานที่นี่ แต่โรงงานย้ายไปนานแล้ว
列车即将进站，他连忙收好电脑，急忙站起来。|The train was about to arrive, and he quickly packed away his computer and stood up.|รถไฟกำลังเข้าสถานี เขารีบเก็บคอมพิวเตอร์แล้วลุกขึ้นทันที
她始终没有放弃，身体渐渐恢复，医生说早晚能正常走路。|She never gave up; she gradually recovered, and the doctor said she would eventually walk normally.|เธอไม่ยอมแพ้ อาการค่อย ๆ ฟื้น หมอบอกว่าไม่ช้าก็เร็วจะเดินได้ตามปกติ''',
'我曾经明天去过。|我曾经去过那里。|曾经表示过去经历，不与明天这一未来时间搭配。',
'连忙常用于叙事中对情况作反应；尽快是目标要求，不保证立刻发生。',309)
g(5,'词类·副词','惯常行为与亲自尽量','老是；通常；时常；尽量；亲自',
'通常给出一般规律，时常说明经常发生，老是常带抱怨。尽量表示在可能范围内努力做到；亲自强调行动者本人参与而未委托别人。',
'通常 describes the usual pattern, 时常 frequent occurrence, and 老是 often a complaint. 尽量 asks for the best feasible effort; 亲自 highlights personal participation rather than delegation.',
'通常 บอกแบบแผนทั่วไป 时常 เกิดบ่อย 老是 มักบ่น 尽量 คือพยายามให้ได้ภายในข้อจำกัด และ 亲自 เน้นว่าบุคคลนั้นลงมือเองไม่ฝากคนอื่น',
'''这家店通常九点开门，老板时常提前到。|This shop usually opens at nine, and the owner often arrives early.|ร้านนี้มักเปิดเก้าโมง เจ้าของมาถึงก่อนเวลาอยู่บ่อย ๆ
你老是忘带钥匙，最好在门口贴张纸。|You keep forgetting your keys; it would be best to put a note by the door.|คุณลืมเอากุญแจอยู่เรื่อย ติดกระดาษเตือนตรงประตูดีกว่า
我会尽量安排时间，亲自去车站接你。|I will try to make time and pick you up at the station myself.|ฉันจะพยายามจัดเวลาไปรับคุณที่สถานีด้วยตัวเอง''',
'他亲自让秘书去接人。|他亲自去接人。|亲自强调本人做后面的动作；若让秘书去，本人亲自做的是安排而非接人。',
'尽量不是保证，一定更确定；亲自与自己都可指本人，但亲自更强调重要性。',309)
g(5,'词类·副词','触发、承接与似真判断','便；一旦；似乎；仿佛',
'便连接紧接发生的后果，语气较书面；一旦表示某种条件一出现就触发后果。似乎和仿佛表示根据观察作出的不确定判断，仿佛还可用于比喻。',
'便 formally links a prompt consequence; 一旦 introduces a condition whose occurrence triggers a result. 似乎 and 仿佛 hedge an impression, with 仿佛 also supporting similes.',
'便 เชื่อมผลที่ตามทันทีอย่างเป็นภาษาเขียน 一旦 บอกเงื่อนไขที่เมื่อเกิดแล้วกระตุ้นผล 似乎 และ 仿佛 แสดงข้อสังเกตที่ไม่แน่ชัด และ 仿佛 ใช้เปรียบเหมือนได้ด้วย',
'''门一开，孩子们便跑进了院子。|As soon as the door opened, the children ran into the courtyard.|ประตูเปิด เด็ก ๆ ก็วิ่งเข้าลานทันที
一旦发现漏水，请先关闭总阀门。|If a leak is discovered, turn off the main valve first.|เมื่อพบว่าน้ำรั่ว ให้ปิดวาล์วหลักก่อน
他似乎忘了约定，站在那里仿佛第一次见到我。|He seemed to have forgotten our arrangement and stood there as though seeing me for the first time.|เขาดูเหมือนลืมนัด ยืนราวกับเพิ่งพบฉันเป็นครั้งแรก''',
'似乎一定是他。|似乎是他。|似乎表示不确定，与一定的确定程度冲突。',
'一旦比如果更强调触发点及其重要后果；仿佛可表示想象中的相似。',309)
g(5,'词类·副词','判断、意外与相反结果','毕竟；居然；反正；根本；果然；简直；绝对；的确；反而；白；刚好；可3',
'毕竟提醒不能忽略的事实；果然符合预期，居然违背预期；反而表示相反结果。根本常加强否定，白表示努力无效，反正强调无论怎样结论不变。',
'毕竟 recalls a decisive fact; 果然 confirms an expectation, 居然 violates it, and 反而 reverses an expected result. 根本 often strengthens a negative; 白 marks wasted effort and 反正 an unchanged conclusion.',
'毕竟 เตือนข้อเท็จจริงสำคัญ 果然 ตรงตามคาด 居然 เกินคาด 反而 ได้ผลตรงข้าม 根本 มักเน้นปฏิเสธ 白 คือเสียแรง และ 反正 ยืนยันว่าข้อสรุปไม่เปลี่ยน',
'''他毕竟刚入职，不熟悉流程的确很正常。|He has only just joined, after all; being unfamiliar with the procedures is indeed normal.|อย่างไรเขาก็เพิ่งเริ่มงาน การยังไม่คุ้นขั้นตอนเป็นเรื่องปกติจริง ๆ
本想省时间，结果迷了路，反而晚了半小时，简直急坏了。|We meant to save time but got lost and arrived half an hour later instead, which was terribly frustrating.|ตั้งใจประหยัดเวลา กลับหลงทางและสายไปครึ่งชั่วโมง ร้อนใจมากจริง ๆ
你说他会来，他果然来了；没想到他居然刚好坐在我旁边。|You said he would come, and he did; unexpectedly, he happened to sit right next to me.|คุณบอกว่าเขาจะมา เขาก็มาจริง ไม่นึกว่าเขาจะบังเอิญนั่งข้างฉันพอดี''',
'我根本喜欢这本书。|我根本不喜欢这本书。|根本作语气副词通常在否定句中加强否定。',
'果然与居然由预期决定；白跑一趟表示没有达到目的；绝对用于强断言需有依据。',309)
g(5,'词类·介词','起点、方向、对象与根据','自从；朝；沿（着）；替；同1；较2；凭；据；依据',
'自从引出持续变化的起点；朝指方向，沿着指路径。替表示代替或为人做事，同引出交往对象，较引出比较对象；凭、据、依据标明凭借或根据。',
'自从 introduces a starting point, 朝 a direction and 沿着 a path. 替 marks acting for someone, 同 an interaction partner, 较 a comparison, and 凭/据/依据 grounds or evidence.',
'自从 บอกจุดเริ่ม 朝 บอกทิศ 沿着 บอกเส้นทาง 替 ทำแทนหรือเพื่อใคร 同 คู่ปฏิสัมพันธ์ 较 คู่เปรียบเทียบ และ 凭 据 依据 บอกสิ่งที่อาศัยหรือหลักฐาน',
'''自从搬家以后，她每天沿着河边朝学校走。|Since moving, she walks along the river toward school every day.|ตั้งแต่ย้ายบ้าน เธอเดินเลียบแม่น้ำไปทางโรงเรียนทุกวัน
请替我同房东谈谈，看看租金能否较去年低一些。|Please speak to the landlord for me and see whether the rent can be lower than last year.|กรุณาคุยกับเจ้าของบ้านแทนฉัน ดูว่าค่าเช่าจะต่ำกว่าปีก่อนได้ไหม
据调查，多数人支持新方案，但不能仅凭印象作决定，应依据数据。|According to the survey, most people support the plan, but decisions should use data rather than impressions alone.|จากการสำรวจ คนส่วนใหญ่สนับสนุนแผนใหม่ แต่ควรตัดสินตามข้อมูล ไม่ใช่แค่ความรู้สึก''',
'沿着北京出发。|从北京出发。|沿着引出延伸的路线；出发点用从或自。',
'朝突出朝向但未必到达；向用途更广。替强调为别人承担动作。',309)
g(5,'词类·连词助词','正式连接与比拟','以及；同2；从而；可见；假如；总之；似的',
'以及、同连接并列成分；从而引出由前项产生的结果或目标效果，可见引出推断，总之收束总结。似的接在名词或短语后表示比拟。',
'以及/同 coordinate items; 从而 introduces a resulting effect, 可见 an inference, and 总之 a summary. 似的 follows a noun or phrase to mark resemblance.',
'以及 และ 同 เชื่อมสิ่งเสมอกัน 从而 บอกผลที่เกิดตามมา 可见 นำข้ออนุมาน 总之 สรุป และ 似的 อยู่หลังคำนามหรือวลีเพื่อบอกความเปรียบเหมือน',
'''报告介绍了市场变化以及我们同合作方的安排。|The report described market changes and our arrangements with partners.|รายงานแนะนำความเปลี่ยนแปลงของตลาดและข้อตกลงกับคู่ค้า
他每天记录开支，从而发现了浪费；可见记账确实有用。|He recorded spending daily and thereby found waste; clearly, bookkeeping is useful.|เขาจดรายจ่ายทุกวันจึงพบการสิ้นเปลือง เห็นได้ว่าการทำบัญชีมีประโยชน์
孩子像小鸟似的跑过来；总之，大家都很高兴。|The child ran over like a little bird; in short, everyone was happy.|เด็กวิ่งมาเหมือนนกน้อย กล่าวโดยรวมทุกคนมีความสุข''',
'他似的老师一样说话。|他说话像老师似的。|比拟格式通常是“像+对象+似的”，似的在比较对象后。',
'从而偏客观后果；因此用于直接因果；可见从事实推出判断。假如的完整结构见假设复句。',309)
g(5,'固定短语','反复、过程中变化与随即行动','A来A去；A着A着；没A没B；说A就A',
'A来A去表示反复动作；A着A着表示动作进行中发生变化；没A没B常整体表示缺乏某种特征；说A就A强调决定后马上做。',
'A来A去 repeats an action; A着A着 leads to a change during an ongoing action. 没A没B forms lexicalized descriptions of absence, while 说A就A highlights immediate action after a decision.',
'A来A去 ทำซ้ำไปมา A着A着 บอกการเปลี่ยนระหว่างทำ 没A没B มักเป็นวลีตายตัวบอกความขาด และ 说A就A ย้ำว่าพูดแล้วลงมือทันที',
'''他想来想去，还是决定留下。|After thinking it over repeatedly, he decided to stay.|เขาคิดไปคิดมาแล้วตัดสินใจอยู่ต่อ
我们聊着聊着，忽然发现外面天亮了。|As we chatted, we suddenly realized it was daylight outside.|เราคุยไปคุยมา ก็พบว่าข้างนอกสว่างแล้ว
他平时没心没肺，旅行却说走就走，从不拖延。|He is usually carefree, but when traveling he sets off as soon as he decides.|ปกติเขาสบาย ๆ ไม่คิดมาก แต่จะเดินทางก็ออกทันที ไม่ผัดวัน''',
'他走来了走去。|他走来走去。|A来A去中一般不在中间插入完成体“了”。',
'想来想去重反复；想着想着重过程中的转变。没心没肺等语块要注意褒贬和场景。',309)
g(5,'固定短语','不得了与用不着','不得了；用不着',
'不得了表示程度极高，也可独立表示情况严重；用不着表示不必要，重点不是能力，而是没有需要。',
'不得了 expresses an extreme degree and can stand alone for a serious situation. 用不着 means there is no need, rather than no ability, to do something.',
'不得了 แสดงระดับสูงมากและใช้เดี่ยว ๆ บอกว่าแย่แล้วได้ ส่วน 用不着 คือไม่จำเป็นทำ ไม่ได้หมายถึงไม่มีความสามารถ',
'''听说女儿回来了，他高兴得不得了。|He was extremely happy to hear his daughter had returned.|ได้ยินว่าลูกสาวกลับมาแล้ว เขาดีใจมากเหลือเกิน
只是问个路，用不着这么客气。|You are only asking directions; there is no need to be so formal.|แค่ถามทาง ไม่จำเป็นต้องเกรงใจขนาดนี้
不得了，厨房的水已经流到客厅了！|Oh no, water from the kitchen has reached the living room!|แย่แล้ว น้ำจากครัวไหลมาถึงห้องรับแขกแล้ว''',
'我没钱，用不着买。|我没钱，买不起。|没有经济能力用买不起；用不着表示无需购买。',
'用不着与不用意思近；不得了作程度补语时通常以得连接。',309)
g(5,'固定格式','观察角度与延续起点','从……来看；（自）……以来',
'从……来看限定判断所依据的角度或证据；自……以来引出从过去某时持续到参考时点的区间，后面通常有持续、变化或多次事件。',
'从…来看 frames the perspective or evidence for a judgment. 自…以来 spans from a past starting point to a reference time, usually describing duration, change or repeated events.',
'从…来看 กำหนดมุมมองหรือหลักฐานของการตัดสิน 自…以来 ครอบคลุมช่วงจากจุดหนึ่งในอดีตถึงเวลาที่อ้างถึง มักตามด้วยเหตุการณ์ต่อเนื่องหรือการเปลี่ยนแปลง',
'''从票价来看，坐火车比开车划算。|Judging by ticket prices, taking the train is better value than driving.|ดูจากราคาตั๋ว นั่งรถไฟคุ้มกว่าขับรถ
自开学以来，她已经借了十二本书。|Since the semester began, she has borrowed twelve books.|ตั้งแต่เปิดเทอม เธอยืมหนังสือแล้วสิบสองเล่ม
从大家的反应来看，这次调整以来服务明显改善了。|Judging by people's reactions, service has clearly improved since the adjustment.|ดูจากปฏิกิริยาของทุกคน บริการดีขึ้นชัดเจนตั้งแต่ปรับเปลี่ยนครั้งนี้''',
'从明天以来，我很忙。|从明天开始，我会很忙。|以来的起点应是过去的时间；未来起点用开始、起。',
'以来强调到目前或参照时点；以后只强调后续，不一定一直持续。',309)
g(5,'固定格式','组成与分头行动','由……组成；A的A，B的B',
'由……组成说明整体的构成成员。A的A，B的B用相同结构并列不同人的动作，描写同时分头做事，常接复数人群背景。',
'由…组成 identifies the members of a whole. A的A，B的B pairs different actions by different people, describing a group simultaneously going about separate activities.',
'由…组成 อธิบายส่วนประกอบขององค์รวม ส่วน A的A，B的B วางการกระทำของคนแต่ละกลุ่มคู่กัน เพื่อบรรยายว่าต่างคนต่างทำสิ่งของตนพร้อมกัน',
'''这个乐队由五名大学生组成。|This band consists of five university students.|วงดนตรีนี้ประกอบด้วยนักศึกษาห้าคน
休息时间，大家喝水的喝水，聊天的聊天。|During the break, some drank water and others chatted.|ช่วงพัก บางคนดื่มน้ำ บางคนคุยกัน
队伍由本地居民和志愿者组成，收拾的收拾，登记的登记。|The team consisted of residents and volunteers, some cleaning and others registering items.|ทีมประกอบด้วยชาวบ้านและอาสาสมัคร บ้างเก็บกวาด บ้างลงทะเบียน''',
'五个人由一个小组组成。|一个小组由五个人组成。|由……组成的主语是整体，组成成员放在由后。',
'由…组成说结构；由…负责说分工，不能互换。',309)
g(5,'固定格式','两难处境','X也不是，Y也不是；X也X不得，Y也Y不得',
'这两个格式都描写无论怎样做都不合适的尴尬处境。也不是否定选项的合适性，V不得说明受到情境、规则或心理限制。',
'Both frames depict a dilemma in which neither available response seems suitable. 也不是 rejects an option’s appropriateness; V不得 describes a practical, social or emotional constraint.',
'สองโครงนี้บอกสถานการณ์ลำบากใจที่เลือกทางไหนก็ไม่เหมาะ 也不是 ปฏิเสธความเหมาะสมของทางเลือก ส่วน V不得 บอกข้อจำกัดจากสถานการณ์ กฎ หรือจิตใจ',
'''客人还没走，我睡也不是，坐着等也不是。|The guests had not left; going to bed or sitting there waiting both felt awkward.|แขกยังไม่กลับ จะนอนก็ไม่เหมาะ จะนั่งรอก็ไม่เข้าที
孩子犯了错，她打也打不得，骂也骂不得。|The child had made a mistake, but she felt unable to hit or scold him.|ลูกทำผิด เธอจะตีก็ไม่ลง จะดุก็ไม่ลง
门卡不见了，我进也不是，走也不是，只好给前台打电话。|My key card was missing; I could neither enter nor simply leave, so I called reception.|บัตรห้องหาย จะเข้าก็ไม่ได้ จะไปก็ไม่ได้ จึงโทรหาประชาสัมพันธ์''',
'我看也看不，走也走不。|我看也看不得，走也走不得。|固定格式使用“动词+不得”，不能只保留“不”。',
'一般的不能说明单项限制；成对格式突出进退两难和说话人的情绪。',309)
g(5,'固定格式','同一事物的两面与闲着也是闲着','X是它，Y也是它；X着也是X着',
'X是它，Y也是它强调同一事物同时带来两种常常相反的效果。X着也是X着常以闲着、等着等状态引出顺便做另一事的建议。',
'X是它，Y也是它 attributes two often opposing effects to the same thing. X着也是X着 commonly describes an idle state to suggest making productive use of that time.',
'X是它，Y也是它 ชี้ว่าสิ่งเดียวให้ผลสองด้านที่มักตรงกันข้าม X着也是X着 มักบอกว่ายังว่างหรือรออยู่ จึงเสนอให้ทำอีกอย่างไปด้วย',
'''让人方便的是手机，让人分心的也是它。|The phone makes life convenient, but it is also what distracts us.|มือถือทำให้สะดวก แต่สิ่งที่ทำให้เสียสมาธิก็คือมันเช่นกัน
闲着也是闲着，不如一起把阳台收拾了。|Since we are doing nothing anyway, why not tidy the balcony together?|ไหน ๆ ก็ว่างแล้ว ช่วยกันจัดระเบียงดีกว่า
等着也是等着，我先把明天的路线查一查。|Since I have to wait anyway, I will look up tomorrow's route.|ไหน ๆ ก็ต้องรอ ฉันจะค้นเส้นทางพรุ่งนี้ก่อน''',
'闲了也是闲着。|闲着也是闲着。|强调持续状态时前后保持“X着”的平行结构。',
'这一类口语格式依赖上下文；“闲着也是闲着”常有轻松邀请的语气。',310)
g(5,'固定格式','总结让步与称赞反驳','不管怎样说；真有你/他/她的；X什么X；什么X不X（的）',
'不管怎样说在讨论后保留一个结论；真有你的可赞叹能力，也可能反讽。X什么X与什么X不X的常否定对方正在做的动作或过分讲究的说法，语气较强。',
'不管怎样说 preserves a conclusion despite discussion. 真有你的 praises ingenuity or, with different context, sounds ironic. X什么X and 什么X不X的 often reject an action or verbal distinction forcefully.',
'不管怎样说 คงข้อสรุปไว้หลังอภิปราย 真有你的 ชมความสามารถหรือประชดตามบริบท X什么X และ 什么X不X的 มักค้านการกระทำหรือคำพูดของอีกฝ่ายด้วยน้ำเสียงแรง',
'''不管怎样说，你愿意承认错误就是进步。|Whatever else can be said, being willing to admit the mistake is progress.|ไม่ว่าอย่างไร การยอมรับผิดก็เป็นความก้าวหน้า
这么快就修好了，真有你的！|You fixed it so quickly—impressive!|ซ่อมเสร็จเร็วขนาดนี้ คุณเก่งจริง ๆ
“笑什么笑，快来帮忙！”“什么麻烦不麻烦的，朋友就该互相帮。”|“Stop laughing and help!” “Do not worry about being a bother; friends should help each other.”|“หัวเราะอะไร รีบมาช่วย!” “อย่าพูดว่าเป็นภาระเลย เพื่อนก็ควรช่วยกัน”''',
'我笑什么很开心。|笑什么笑，快做事。|X什么X是带反驳语气的重复格式，不是一般原因陈述。',
'强语气不适合陌生人服务场景；可换成“请别笑了，帮我一下”。',310)
g(5,'固定格式','不做可惜与按意愿决定','不X白不X；X来X去，都是/就是……；动词+什么（就）是什么',
'不X白不X表示机会可得，不利用很可惜；X来X去总结反复之后的同一结论。要什么就是什么等格式允许对方自由选择，也可能随语境表达无奈。',
'不X白不X encourages taking an available opportunity. X来X去 summarizes an unchanged outcome after repetition. V什么就是什么 lets someone choose freely, sometimes with resignation.',
'不X白不X บอกว่ามีโอกาสแล้วไม่ใช้ก็น่าเสียดาย X来X去 สรุปว่าทำซ้ำแล้วผลก็เหมือนเดิม ส่วน V什么就是什么 ให้เลือกได้ตามใจ บางครั้งแฝงความจำใจ',
'''门票是赠送的，不看白不看，我们进去吧。|The tickets are complimentary; it would be a waste not to watch, so let us go in.|ตั๋วฟรี ไม่ดูก็น่าเสียดาย เข้าไปกันเถอะ
挑来挑去，他还是买了最开始看的那件外套。|After choosing over and over, he bought the first coat he had looked at.|เลือกไปเลือกมา เขาก็ซื้อเสื้อตัวแรกที่ดู
今天你生日，想吃什么就是什么，我来做。|It is your birthday; you choose what to eat and I will cook it.|วันนี้วันเกิดคุณ อยากกินอะไรก็เอาอย่างนั้น ฉันทำให้''',
'不买白买。|不买白不买。|表示“不利用机会可惜”的格式前后都要有不。',
'不X白不X偏口语，不应用来暗示不当获利；书面可说“应充分利用机会”。',310)
g(5,'句子成分·状语','多项状语的次序','多项状语',
'多个状语一般按时间、处所、对象、方式等组织，范围、否定和能愿成分的位置还决定修饰对象。表达复杂时先找主干，再检查每个状语的作用域。',
'Multiple adverbials commonly move from time and place toward participants and manner. Scope, negation and modals affect interpretation; identify the main clause before checking what each modifier governs.',
'เมื่อมีส่วนขยายกริยาหลายส่วน มักเรียงเวลา สถานที่ ผู้เกี่ยวข้อง แล้ววิธีทำ ตำแหน่งคำบอกขอบเขต ปฏิเสธ และกริยาช่วยมีผลต่อความหมาย ควรหาประธานกริยาหลักก่อน',
'''他昨天下午在办公室里认真地向同事解释了新方案。|Yesterday afternoon he carefully explained the new plan to colleagues in the office.|เมื่อวานบ่ายเขาอธิบายแผนใหม่ให้เพื่อนร่วมงานในสำนักงานอย่างละเอียด
我们明天上午一起坐地铁去博物馆。|Tomorrow morning we will go to the museum together by metro.|พรุ่งนี้เช้าเราจะนั่งรถไฟใต้ดินไปพิพิธภัณฑ์ด้วยกัน
她只在周末给孩子做甜点，平时并不做。|She makes desserts for the children only on weekends, not on weekdays.|เธอทำขนมให้ลูกเฉพาะวันหยุด ปกติวันธรรมดาไม่ทำ''',
'他解释认真地昨天在教室。|他昨天在教室里认真地解释了。|状语一般在谓语前，时间与处所常在方式状语前。',
'只在周末做限制时间；周末只做甜点限制动作对象。语序不仅是形式，还改变焦点。',310)
g(5,'句子成分·补语','做得做不得与极高程度','动词+得/不得；形容词/心理动词+得+不得了',
'V得/V不得表示是否允许、值得或适合做，常见于口语评价。A得不得了描述极高程度，中间“得”连接补语，不能写成结构助词“的”。',
'V得/V不得 judge permission, suitability or acceptability. A得不得了 expresses an extreme degree; 得 introduces the complement and must not be replaced by the modifier particle 的.',
'V得 หรือ V不得 ประเมินว่าอนุญาต เหมาะ หรือควรทำหรือไม่ A得不得了 แสดงระดับสูงมาก โดย 得 เชื่อมส่วนเสริม ห้ามใช้ 的 แทน',
'''药可乱吃不得，先看清说明书。|You must not take medicine carelessly; read the instructions first.|ยากินสุ่มสี่สุ่มห้าไม่ได้ ต้องอ่านคำอธิบายก่อน
这个玩笑开不得，会伤他的心。|This is not a joke you can make; it would hurt him.|เรื่องนี้ล้อเล่นไม่ได้ จะทำให้เขาเสียใจ
收到录取通知书后，她激动得不得了。|She was tremendously excited after receiving the admission letter.|หลังได้รับจดหมายตอบรับ เธอตื่นเต้นอย่างยิ่ง''',
'他高兴的不得了。|他高兴得不得了。|程度补语前使用得；的通常连接定语与名词。',
'吃不得可有禁忌或不适合义；吃不了多指能力、数量或条件不能完成。',310)
g(5,'句子成分·补语','趋向补语的状态义','动词/形容词+下来/下去/起来/过来/过去',
'趋向词可不表示空间移动：下来常表由动到静或保存，下去表示持续，起来表示开始或感受，过来可表示恢复清醒，过去可表示失去意识等状态转变。',
'Directional complements extend beyond movement: 下来 often settles or preserves, 下去 continues, 起来 starts or conveys an impression, 过来 can restore awareness, and 过去 can mark losing it.',
'คำเสริมทิศทางมีความหมายด้านสภาพได้ 下来 มักสงบลงหรือเก็บไว้ 下去 ต่อเนื่อง 起来 เริ่มหรือให้ความรู้สึก 过来 ฟื้นคืน และ 过去 อาจหมดสติ',
'''听到解释以后，他终于冷静下来了。|After hearing the explanation, he finally calmed down.|พอฟังคำอธิบาย เขาก็สงบลงในที่สุด
这个办法听起来不错，我们先坚持做下去。|This method sounds good; let us keep using it for now.|วิธีนี้ฟังดูดี เราลองทำต่อไปก่อน
她累得晕过去，过了几分钟才醒过来。|She fainted from exhaustion and regained consciousness a few minutes later.|เธอเหนื่อยจนเป็นลม ผ่านไปหลายนาทีจึงฟื้นขึ้น''',
'请继续坚持起来。|请继续坚持下去。|继续强调延续，用下去；起来通常引出开始或感受。',
'记下来突出保存结果；记起来突出回忆浮现。不能只按字面方向理解。',310)
g(5,'句子成分·补语','得字状态补语','动词/形容词+得+动词短语；动词/形容词+得+主谓短语；动词/形容词+得+固定短语',
'得后可用复杂短语描写动作方式、状态或造成的结果。若动词有宾语，通常重复动词或把宾语前置，避免在动宾之间错误插入补语。',
'A phrase after 得 describes manner, state or a resulting situation. When the verb has an object, repeat the verb or front the object rather than placing a complement between a verb and its object.',
'หลัง 得 ใช้วลีซับซ้อนบอกลักษณะ สภาพ หรือผลได้ หากกริยามีกรรม มักซ้ำกริยาหรือนำกรรมไว้ก่อน เพื่อไม่แทรกส่วนเสริมระหว่างกริยากับกรรมผิดตำแหน่ง',
'''他说得大家都笑了，气氛一下子轻松起来。|What he said made everyone laugh and immediately relaxed the atmosphere.|เขาพูดจนทุกคนหัวเราะ บรรยากาศผ่อนคลายทันที
这封信写得很有条理，读起来一点儿也不费劲。|This letter is well organized and effortless to read.|จดหมายนี้เขียนมีระเบียบ อ่านแล้วไม่ยากเลย
她打球打得满头大汗，还不肯休息。|She played ball until she was covered in sweat and still refused to rest.|เธอเล่นบอลจนเหงื่อเต็มหน้า แต่ยังไม่ยอมพัก''',
'他唱得歌很好听。|他唱歌唱得很好听。|动词带宾语“歌”时，可重复动词再接得补语。',
'状语认真地写说明写的方式；补语写得很认真评价动作呈现的状态或效果。',310)
g(5,'特殊句型','有着、附着与把的转换','主语+有+着+宾语；主语+动词+有+宾语；主语+把+宾语+一+动词；主语+把+宾语1+动词+宾语2',
'有着描写较稳定的拥有关系；写有、印有等说明附着在表面的内容。把字句中“一+动词”可引出迅速动作，双宾结构说明对象的给予、命名或处理结果。',
'有着 describes a stable possession; 写有/印有 report attached written content. In 把 sentences, 一+V can present a quick action, while a following object identifies a transfer, naming or other result.',
'有着 บอกการมีอย่างค่อนข้างมั่นคง 写有 และ 印有 บอกข้อความบนพื้นผิว ในประโยค 把 รูป 一+V อาจเป็นการกระทำฉับไว ส่วนกรรมหลังกริยาระบุผล การให้ หรือการตั้งชื่อ',
'''这座老城有着丰富的历史，门口的牌子上写有建成日期。|This old city has a rich history; a sign at the entrance bears the completion date.|เมืองเก่านี้มีประวัติยาวนาน ป้ายหน้าประตูเขียนวันที่ก่อสร้างเสร็จ
他把门一关，外面的声音就听不见了。|He shut the door, and the outside noise disappeared.|เขาปิดประตูทีเดียว ก็ไม่ได้ยินเสียงข้างนอกแล้ว
大家把那位热心的老人叫作“社区爷爷”。|Everyone calls the helpful old man “Grandpa of the Community.”|ทุกคนเรียกชายชราผู้ใจดีคนนั้นว่า “คุณปู่ของชุมชน”''',
'墙上有着写一个通知。|墙上写有一个通知。|说明表面附着内容可用“写有”；不要混合“有着”和“写”。',
'有着通常不能机械替换所有“有”，如具体询问“有几本书”更自然。',310)
g(5,'特殊句型','连动、差量与给字被动','前后两个动词性词语具有因果、转折、条件关系；A+形容词+B+数量补语；主语+被/叫/让+宾语+给+动词+其他成分',
'连动句以同一主语连续组织动作，可隐含因果或条件。比较的差量放在形容词后，正式表达可省比。被动句中给可加强动作造成的影响。',
'Serial verbs share a subject and may imply cause or condition. A comparative difference follows the adjective; some formal patterns omit 比. 给 in a passive emphasizes the action’s impact.',
'ประโยคกริยาเรียงใช้ประธานร่วมและอาจสื่อเหตุหรือเงื่อนไข จำนวนส่วนต่างวางหลังคำคุณศัพท์และบางแบบละ 比 ได้ ส่วน 给 ในประโยคถูกกระทำช่วยเน้นผลกระทบ',
'''他忘带门卡进不了楼，只能在外面等。|He could not enter the building because he had forgotten his key card, so he had to wait outside.|เขาลืมบัตรจึงเข้าตึกไม่ได้ ต้องรอข้างนอก
哥哥高我三厘米，可我跑得比他快。|My older brother is three centimeters taller than me, but I run faster.|พี่ชายสูงกว่าฉันสามเซนติเมตร แต่ฉันวิ่งเร็วกว่าเขา
刚写好的文件被他不小心给删掉了。|The document I had just finished was accidentally deleted by him.|เอกสารที่เพิ่งเขียนเสร็จถูกเขาลบโดยไม่ตั้งใจ''',
'哥哥三厘米高我。|哥哥高我三厘米。|差量在形容词和比较对象后；也可说“比我高三厘米”。',
'“给”在此不是给予；正式书面被动句可省掉加强语气的给。',310)
g(5,'复句·承接选择','承接与选择方案','……，便……；或是……，或是……',
'便常用于书面叙事，说明前项完成后自然或立即出现后项。或是……或是列出可选择的方案，不像不是……就是那样强调排他性和猜测。',
'便 often narrates a natural or prompt consequence after a preceding event. 或是…或是 presents alternative plans without necessarily expressing the exclusiveness of 不是…就是.',
'便 ใช้ในเรื่องเล่าภาษาเขียนให้ผลตามมาโดยธรรมชาติหรือทันที 或是…或是 เสนอทางเลือก โดยไม่จำเป็นต้องย้ำว่าเป็นอย่างใดอย่างหนึ่งเท่านั้นเหมือน 不是…就是',
'''确认房间没有人以后，她便关灯离开了。|After checking that the room was empty, she turned off the light and left.|เมื่อแน่ใจว่าไม่มีคนในห้อง เธอก็ปิดไฟแล้วออกไป
周末或是去山里走走，或是在家读书，都能放松。|On weekends, either a walk in the hills or reading at home can be relaxing.|สุดสัปดาห์จะเดินเล่นบนเขาหรืออ่านหนังสือที่บ้านก็ผ่อนคลายได้
你或是发邮件，或是直接打电话，收到确认后便可出发。|You can email or call directly; once you have confirmation, you can leave.|คุณส่งอีเมลหรือโทรโดยตรงก็ได้ ได้รับคำยืนยันแล้วก็ออกเดินทางได้''',
'他或是去北京，就是去上海。|他或是去北京，或是去上海。|成对格式应保持一致，避免混搭或是与就是。',
'便与就近义但较书面；或是可列两个以上方案。',310)
g(5,'复句·假设','触发条件、万一与补救','一旦……，就……；假如……，（就）……；万一……，（就）……；……，要不然/不然……',
'假如提出一般假设，一旦强调条件出现便触发后果；万一常引入不太希望发生的小概率情况。要不然/不然给出不按前项行动的结果。',
'假如 sets a general hypothesis; 一旦 stresses the trigger; 万一 usually imagines an unwanted contingency. 要不然/不然 introduces what follows if the preceding action is not taken.',
'假如 ตั้งสมมติฐานทั่วไป 一旦 เน้นจุดกระตุ้น 万一 มักสมมติเหตุไม่พึงประสงค์ที่อาจเกิด และ 要不然 หรือ 不然 บอกผลหากไม่ทำตามข้อความก่อน',
'''假如有机会重新选择，你还会学这个专业吗？|If you could choose again, would you still study this subject?|ถ้ามีโอกาสเลือกใหม่ คุณยังจะเรียนสาขานี้ไหม
万一手机没电，就到服务台联系我。|If your phone happens to run out of power, contact me from the service desk.|หากโทรศัพท์แบตหมด ให้ติดต่อฉันที่จุดบริการ
一旦发现错误就立即改，别拖着，不然会影响后面的工作。|Correct errors as soon as they are found; do not delay, or later work will be affected.|พบข้อผิดพลาดเมื่อไรก็แก้ทันที อย่าถ่วง ไม่เช่นนั้นจะกระทบงานต่อไป''',
'万一你成功了真好。|假如你成功了，那就太好了。|万一通常用于需预防或补救的意外情形，一般愿望用假如更自然。',
'万一更强调预案；如果更中性，不一定暗示风险。',310)
g(5,'复句·因果让步','因而、可见与哪怕','……，因而……；……，可见……；哪怕……，也……',
'因而引出事件结果，可见引出基于证据的判断；哪怕把条件推到极端，强调后项仍然成立，常带坚定或退让到最低限度的语气。',
'因而 introduces a consequence, while 可见 draws an inference from evidence. 哪怕 pushes a condition to an extreme and keeps the result valid, expressing resolve or a minimal concession.',
'因而 บอกผลของเหตุการณ์ 可见 อนุมานจากหลักฐาน ส่วน 哪怕 ตั้งเงื่อนไขสุดขั้วและยืนยันว่าผลยังคงเดิม มักแสดงความมุ่งมั่นหรือยอมลดจนต่ำสุด',
'''连续几天没下雨，因而土壤已经很干了。|There has been no rain for days, so the soil is now dry.|ฝนไม่ตกหลายวัน ดินจึงแห้งมากแล้ว
这么晚图书馆还坐满了人，可见这里的学习气氛很浓。|The library is still full so late, which shows the strong study atmosphere here.|ดึกขนาดนี้ห้องสมุดยังเต็ม เห็นได้ว่าบรรยากาศการเรียนที่นี่เข้มข้น
哪怕每天只能练十分钟，我也要坚持。|Even if I can practice only ten minutes a day, I will keep going.|แม้ฝึกได้วันละแค่สิบนาที ฉันก็จะทำต่อเนื่อง''',
'他生病了，可见没来。|他生病了，因而没来。|直接叙述结果用因而；可见后通常是推断结论。',
'哪怕较即使口语且更有极端让步色彩；可见不是普通的“能看见”。',310)
g(5,'复句·递进目的紧缩','出乎预期、目的与必要条件','不但不/不但没有……，反而……；不是……，还/还是……；……，为的是……；没有……就没有……；不……不……；再……也……',
'不但不……反而表达与预期相反的递进；不是……还/还是……否定“仅此就够了”，再补充要求。为的是说明目的；没有……就没有与不……不……提出必要条件；再……也表程度再高也不改变结果。',
'不但不…反而 reverses an expected outcome. 不是…还/还是 rejects the sufficiency of the first item and adds what is still required. 为的是 states purpose; 没有…就没有 and 不…不… express necessary conditions; 再…也 holds a result despite degree.',
'不但不…反而 เพิ่มระดับอย่างสวนคาด 不是…还/还是 ปฏิเสธว่าทำเพียงอย่างเดียวก็พอ แล้วเสริมสิ่งที่ยังต้องทำ 为的是 บอกเป้าหมาย 没有…就没有 กับ 不…不… บอกเงื่อนไขจำเป็น และ 再…也 บอกว่าแม้ระดับสูงก็ไม่เปลี่ยนผล',
'''他不但没有生气，反而安慰我，让我别紧张。|He was not angry; instead, he comforted me and told me not to worry.|เขาไม่เพียงไม่โกรธ กลับปลอบให้ฉันไม่กังวล
我们提前做实验，为的是发现问题；没有充分准备就没有可靠结果。|We experiment early to discover problems; without adequate preparation, there are no reliable results.|เราทดลองล่วงหน้าเพื่อพบปัญหา หากไม่เตรียมให้พอก็ไม่มีผลที่เชื่อถือได้
这份工作再忙也要认真，不检查清楚不签字。|However busy this job gets, we must be careful; do not sign until checks are complete.|งานนี้ยุ่งแค่ไหนก็ต้องรอบคอบ ตรวจไม่ครบจะไม่เซ็น''',
'他再忙都也帮助我。|他再忙也会帮助我。|再……也的核心呼应是再与也，不再堆叠都。',
'“不见不散”是约定见面前不离开；“再累也要做”表达程度让步，不能把再理解成再次。',311)

g(6,'语素','类前缀：构词与语义范围','超—；多—；反—；无—；亚—；准—',
'类前缀在构词中提供稳定的语义方向：超表示超过，多表示多种，反表示相反或反对，无表示缺少，亚表示次一级，准表示接近标准但尚未完全达到。',
'These prefix-like morphemes shape word meaning: 超 exceeds, 多 multiplies, 反 opposes, 无 lacks, 亚 is secondary, and 准 approaches a recognized status without fully holding it.',
'หน่วยคำคล้ายอุปสรรคให้ทิศความหมายคงที่ 超 เกิน 多 หลาย 反 ตรงข้ามหรือต่อต้าน 无 ไม่มี 亚 รองลงมา และ 准 ใกล้ได้สถานะนั้นแต่ยังไม่เต็มที่',
'''这座超大型图书馆提供多语种导览。|This very large library offers multilingual tours.|ห้องสมุดขนาดใหญ่มากแห่งนี้มีการนำชมหลายภาษา
反浪费活动提倡无纸化办公，但并不要求所有资料都消失。|The anti-waste campaign promotes paperless work without demanding that all documents disappear.|กิจกรรมต้านความสิ้นเปลืองส่งเสริมงานไร้กระดาษ แต่ไม่ได้ให้ข้อมูลทั้งหมดหายไป
这位准毕业生正在研究亚热带地区的植物。|This soon-to-graduate student is researching plants in subtropical regions.|นักศึกษาที่ใกล้จบคนนี้กำลังวิจัยพืชในเขตกึ่งร้อน''',
'他已经是准毕业了学生。|他已经是准毕业生了。|准与后面的身份名词结合构词，不能把体标记插进词内。',
'超前缀不等于副词特别；准毕业生描述身份阶段，准确的准是独立词义。',312)
g(6,'语素','类后缀：过程、形式与性质','—化；—式；—型；—性',
'化表示转化过程或使成某状态，式表示方式或样式，型表示类型，性将性质抽象化。构词要遵循已有习惯，不可把后缀当作任何词后的通用装饰。',
'化 marks transformation, 式 a format or style, 型 a type, and 性 an abstract property. Established usage constrains word formation; suffixes are not interchangeable decorations.',
'化 บอกกระบวนการเปลี่ยน 式 รูปแบบหรือวิธี 型 ประเภท และ 性 คุณสมบัตินามธรรม ต้องสร้างคำตามแบบที่ใช้จริง ไม่สามารถเติมหลังทุกคำได้ตามใจ',
'''数字化管理提高了资料检索的便利性。|Digital management improved the convenience of retrieving documents.|การจัดการแบบดิจิทัลเพิ่มความสะดวกในการค้นเอกสาร
学校采用讨论式教学，鼓励学生提出不同意见。|The school uses discussion-based teaching and encourages different views.|โรงเรียนใช้การสอนแบบอภิปรายและส่งเสริมความคิดเห็นที่ต่างกัน
这是一家服务型企业，重视员工培训的持续性。|This is a service-oriented company that values continuous staff training.|นี่คือบริษัทประเภทบริการที่ให้ความสำคัญกับการฝึกพนักงานอย่างต่อเนื่อง''',
'这个办法很科学性。|这个办法很科学。|科学性是名词；很后直接接形容词科学。',
'安全是形容词或名词；安全性着重可分析的属性，常在论述中作主宾语。',312)
g(6,'词类·代词','“人家”的指代与语气','人家',
'人家可指别人、某个人或家庭，也可在亲近口语中委婉指自己，须依语境判断。带“别人都做到了”的比较时，常隐含赞许或对听者的提醒。',
'人家 can mean other people, a particular person or household, and sometimes the speaker in intimate speech. Its reference comes from context and may carry praise, comparison or a soft complaint.',
'人家 หมายถึงคนอื่น บุคคลหนึ่ง ครอบครัว หรือผู้พูดเองในภาษาสนิท ต้องดูบริบท และอาจแฝงคำชม การเปรียบเทียบ หรือการบ่นเบา ๆ',
'''别拿人家的东西，先问清楚是谁的。|Do not take someone else's things; first find out whose they are.|อย่าหยิบของคนอื่น ต้องถามให้รู้ก่อนว่าเป็นของใคร
人家已经等了半小时，你至少该解释一下。|They have already waited half an hour; you should at least explain.|เขารอมาครึ่งชั่วโมงแล้ว อย่างน้อยคุณควรอธิบาย
“人家只是想帮你，你怎么还生气了？”她委屈地说。|“I was only trying to help you; why are you angry?” she said, feeling hurt.|“ฉันแค่อยากช่วย ทำไมคุณยังโกรธอีก” เธอพูดอย่างน้อยใจ''',
'正式申请：人家希望得到批准。|正式申请：本人希望得到批准。|人家自指有亲近、撒娇等口语色彩，不适合正式申请。',
'别人通常客观指他人；人家常带对比和态度，阅读时先辨指代。',312)
g(6,'词类·量词','串、滴、枝、扇、卷与番','串；滴；枝；扇；卷1；卷2；番',
'串用于连串物，滴用于少量液体，枝用于花枝或杆状物，扇用于门窗等平面可开合物。卷可计卷状物或书卷，番计一次经历、言语或努力过程。',
'串 counts linked objects, 滴 drops, 枝 stems or slender items, 扇 flat hinged objects. 卷 counts rolls or volumes; 番 counts an episode of effort, experience or speech.',
'串 นับของที่ร้อยหรือเป็นพวง 滴 หยด 枝 กิ่งหรือของยาว 扇 บานประตูหน้าต่าง 卷 ม้วนหรือเล่มหนังสือ และ 番 นับช่วงความพยายาม ประสบการณ์ หรือคำพูด',
'''她抱着一束花，手腕上还挂着一串钥匙。|She held a bouquet, with a bunch of keys hanging from her wrist.|เธออุ้มช่อดอกไม้และมีกุญแจพวงหนึ่งแขวนที่ข้อมือ
窗台上的一枝梅花旁，水珠一滴一滴地落下。|Beside a plum blossom stem on the sill, water fell drop by drop.|ข้างกิ่งดอกเหมยบนขอบหน้าต่าง น้ำหยดลงทีละหยด
推开一扇木门，他找到了一卷旧地图，经过一番研究才看懂。|He pushed open a wooden door and found a roll of old maps, which he understood only after some study.|เขาผลักประตูไม้หนึ่งบาน พบแผนที่เก่าหนึ่งม้วน และต้องศึกษาพักหนึ่งจึงเข้าใจ''',
'一番钥匙放在桌上。|一串钥匙放在桌上。|番计算过程、言语等，串用于相连或成串的物体。',
'一枝花强调枝条；一朵花强调花朵。一番话比一句话范围大，通常是一段话。',312)
g(6,'词类·副词','程度与范围的细化','特；异常；较为；净；一同；大都',
'特是口语程度副词，异常可表示特别高的程度，较为是正式比较程度。净常表示“尽是”并带不满，一同表示共同参与，大都表示多数而非全部。',
'特 is colloquial intensification, 异常 an unusually high degree, 较为 a formal relative degree. 净 often means “nothing but” with disapproval, 一同 means together, and 大都 covers most rather than all.',
'特 เน้นระดับในภาษาพูด 异常 สูงผิดปกติ 较为 ค่อนข้างอย่างเป็นทางการ 净 หมายถึงมีแต่และมักไม่พอใจ 一同 ร่วมกัน และ 大都 ส่วนใหญ่ไม่ใช่ทั้งหมด',
'''今天山顶异常寒冷，大家都觉得特难受。|It is unusually cold at the summit today, and everyone feels very uncomfortable.|ยอดเขาวันนี้หนาวผิดปกติ ทุกคนรู้สึกทรมานมาก
参加者大都没有经验，较为简单的任务应先安排。|Most participants lack experience, so relatively simple tasks should come first.|ผู้เข้าร่วมส่วนใหญ่ไม่มีประสบการณ์ จึงควรเริ่มด้วยงานที่ค่อนข้างง่าย
他净说困难，不提办法；我们还是一同去现场看看吧。|He talks only about difficulties, never solutions; let us go to the site together.|เขาพูดแต่ปัญหา ไม่เสนอวิธีแก้ เราไปดูพื้นที่ด้วยกันเถอะ''',
'所有人都来了，大都没有人缺席。|所有人都来了，没有人缺席。|大都表示多数，不能与没有人这一全称结论机械叠加。',
'净的范围义常带评价；全较中性。异常作副词不同于“发现异常”中的名词。',312)
g(6,'词类·副词','时间持续与反复叮嘱','一时；不时；仍旧；依旧；一向；一再；再三',
'一时表示短暂阶段或眼下，不时表示间或发生；仍旧/依旧表示状态未变，一向概括长期习惯。一再与再三强调重复，多用于请求、提醒或表态。',
'一时 denotes a brief period; 不时 occasional recurrence. 仍旧/依旧 preserve a state, 一向 summarizes a long-standing habit, and 一再/再三 emphasize repeated requests, warnings or assurances.',
'一时 ช่วงสั้นหรือขณะนี้ 不时 เป็นระยะ 仍旧 กับ 依旧 สภาพยังเหมือนเดิม 一向 นิสัยยาวนาน ส่วน 一再 กับ 再三 เน้นเตือน ขอ หรือยืนยันซ้ำ',
'''我一时想不起他的名字，他却不时提到我们以前的事。|I could not recall his name for a moment, though he occasionally mentioned our past.|ฉันนึกชื่อเขาไม่ออกชั่วครู่ แต่เขาพูดถึงเรื่องเก่าของเราเป็นระยะ
这里的街道变了，老茶馆却依旧开着，老板一向热情。|The streets have changed, but the old teahouse remains open and its owner is warm as always.|ถนนเปลี่ยนไป แต่ร้านชาเก่ายังเปิด เจ้าของใจดีเสมอมา
医生再三提醒要休息，他一再答应，却仍旧熬夜。|The doctor repeatedly urged rest; he kept promising, yet continued staying up late.|หมอเตือนหลายครั้งให้พัก เขารับปากซ้ำ ๆ แต่ยังนอนดึกเหมือนเดิม''',
'我一向昨天迟到了。|我昨天一时大意，迟到了。|一向描述长期习惯，不能只修饰昨天一次事件。',
'一时与不时不要混淆；一再强调反复发生，再三常强调多次且认真。',312)
g(6,'词类·副词','情不自禁与特意安排','不禁；赶忙；特地；特意；偷偷',
'不禁表示情绪自然流露而难以控制；赶忙描述立即反应。特地、特意强调专为某目的安排；偷偷表示避开别人注意，常用于有意隐瞒的动作。',
'不禁 marks an involuntary emotional response; 赶忙 a prompt reaction. 特地/特意 highlight a special purpose or arrangement, while 偷偷 describes avoiding others’ notice.',
'不禁 บอกอารมณ์ที่เผลอแสดงออกเอง 赶忙 รีบตอบสนอง 特地 กับ 特意 ตั้งใจจัดทำเพื่อเป้าหมายเฉพาะ และ 偷偷 แอบทำไม่ให้คนสังเกต',
'''读到孩子写的信，她不禁流下了眼泪。|Reading the child's letter, she could not help shedding tears.|อ่านจดหมายของลูกแล้ว เธอกลั้นน้ำตาไว้ไม่อยู่
看见雨点落下，他赶忙把晾在外面的衣服收进来。|Seeing the rain start, he hurried to bring the laundry inside.|เห็นฝนเริ่มตก เขารีบเก็บผ้าที่ตากข้างนอกเข้ามา
朋友特地赶来庆祝，还偷偷准备了蛋糕，特意没提前告诉我。|My friend came especially to celebrate and secretly prepared a cake, deliberately keeping it a surprise.|เพื่อนอุตส่าห์มาเลี้ยงฉลอง แอบเตรียมเค้กและตั้งใจไม่บอกล่วงหน้า''',
'我不禁去超市买米。|我特地去超市买米。|不禁通常用于自然情绪或反应，不用于普通计划性购物。',
'故意强调有意，常负面；特意强调特定目的，多中性或积极；不禁恰好缺少主动控制。',312)
g(6,'词类·副词','未必与过强推断','未必',
'未必否定“必然如此”，表示不一定，而不是肯定相反事实。可用于反驳仅凭单一现象得出的绝对结论，后文常补充其他影响因素。',
'未必 rejects necessity: something is not necessarily so, rather than definitely false. It challenges absolute conclusions drawn from limited evidence and often leads to alternative factors.',
'未必 ปฏิเสธความจำเป็นว่าต้องเป็นเช่นนั้น หมายถึงไม่แน่เสมอไป ไม่ใช่ยืนยันว่าตรงข้าม ใช้โต้ข้อสรุปเด็ดขาดจากหลักฐานเพียงอย่างเดียว',
'''价格高的东西未必更适合你，先想清楚自己的需要。|Expensive things are not necessarily more suitable; consider your needs first.|ของแพงไม่จำเป็นต้องเหมาะกับคุณกว่า คิดถึงความต้องการก่อน
他没有马上回答，未必是不同意，也可能还在考虑。|His failure to answer immediately does not necessarily mean disagreement; he may still be thinking.|เขาไม่ตอบทันทีไม่ได้แปลว่าไม่เห็นด้วยเสมอ อาจยังคิดอยู่
准备得久未必能保证成功，但能减少明显的失误。|Long preparation cannot necessarily guarantee success, but it can reduce obvious mistakes.|เตรียมนานไม่แน่ว่าจะรับประกันความสำเร็จ แต่ลดข้อผิดพลาดชัด ๆ ได้''',
'未必一定不会成功。|未必会成功。|未必已经降低确定程度，叠加一定和多重否定容易造成误读。',
'不一定与未必近义；绝不明确否定，未必保留两种可能。',312)
g(6,'词类·副词','巧合、让步与终得结果','恰好；倒是；干脆；明明；总算',
'恰好表示正巧或正合适；倒是可让步、转折或提出意外优点；干脆表示不再犹豫。明明强调事实清楚却被忽视，总算标记经过等待或困难后的结果。',
'恰好 marks coincidence or exact fit. 倒是 can concede or reveal an unexpected advantage; 干脆 ends hesitation, 明明 stresses an obvious fact, and 总算 a result achieved after delay or difficulty.',
'恰好 บังเอิญหรือพอดี 倒是 ยอมรับหรือพบข้อดีเกินคาด 干脆 ตัดสินใจไม่ลังเล 明明 ข้อเท็จจริงชัดแต่ถูกมองข้าม และ 总算 ผลที่ได้หลังรอหรือผ่านอุปสรรค',
'''我正要找他，他恰好推门进来了。|I was about to look for him when he happened to walk in.|ฉันกำลังจะไปหาเขา เขาก็เปิดประตูเข้ามาพอดี
这里远倒是远，房租却便宜；既然找不到更好的，干脆先住下。|It is far, admittedly, but the rent is low; since we cannot find better, let us simply stay.|ที่นี่ไกลก็จริง แต่ค่าเช่าถูก หาไม่เจอที่ดีกว่าก็อยู่ก่อนเลย
你明明看见提醒了，却还迟到；我们总算等到你了。|You clearly saw the reminder and were still late; we have finally waited long enough for you to arrive.|คุณเห็นข้อความเตือนชัด ๆ ยังมาสาย พวกเรารอจนในที่สุดคุณก็มาถึง''',
'明明他也许不知道。|他明明知道。|明明强调说话人认为事实清楚，不与也许的不确定判断直接叠加。',
'总算强调费时或费力后的达成；终于也可用于不希望发生的最终结果，语义更广。',312)
g(6,'词类·介词','正式时间地点与排除','于；至于；因；除',
'于常用于正式的时间、地点或固定搭配；至于转换论述对象；因引出原因，除表示排除或追加，须看后面与外、还、都等的配合。',
'于 formally marks time, place or a lexical relation. 至于 shifts the topic, 因 supplies a reason, and 除 excludes or adds depending on its pairing with 外, 还 or 都.',
'于 ใช้บอกเวลา สถานที่ หรือคำคู่ในภาษาเป็นทางการ 至于 เปลี่ยนหัวข้อ 因 บอกเหตุ และ 除 ใช้ยกเว้นหรือเพิ่ม โดยดูคำ 外 还 都 ที่ตามมา',
'''展览将于下周三在市美术馆开幕。|The exhibition will open at the city art museum next Wednesday.|นิทรรศการจะเปิดวันพุธหน้าที่หอศิลป์เมือง
交通已经安排好；至于住宿，我们明天再讨论。|Transport is arranged; as for accommodation, we will discuss it tomorrow.|จัดการเดินทางแล้ว ส่วนที่พักค่อยหารือพรุ่งนี้
因道路维修，除公交车外，其他车辆都需绕行。|Because of road repairs, all vehicles except buses must take a detour.|เนื่องจากซ่อมถนน รถอื่นนอกจากรถเมล์ต้องอ้อม''',
'至于我很同意。|至于这个建议，我很同意。|至于引出需要讨论的对象，后面还需完整评论。',
'至于不是对于的简单替代，常有话题转换功能；除…还…是追加，除…都…是排除。',312)
g(6,'词类·连词助词','意外、所字与语气','不料；所；啦；嘛；也好',
'不料引出意外转折；所放在及物动词前构成名词性结构，如所见。啦常融合了与啊的语气，嘛提示显而易见或解释理由；也好可表示接受或并列选择。',
'不料 introduces an unforeseen turn. 所 nominalizes a following transitive verb, as in 所见. 啦 often blends change and exclamation; 嘛 presents an obvious reason, and 也好 accepts or lists alternatives.',
'不料 นำเหตุพลิกผัน 所 อยู่หน้ากริยาสกรรมเพื่อทำเป็นนาม 啦 แสดงการเปลี่ยนพร้อมอารมณ์ 嘛 บอกเหตุที่เห็นชัดหรืออธิบาย และ 也好 ใช้ยอมรับหรือเสนอทางเลือก',
'''他原想早点到，不料路上发生了堵车。|He intended to arrive early, but unexpectedly met a traffic jam.|เขาตั้งใจมาถึงเร็ว แต่ไม่คาดว่ารถจะติด
把你所了解的情况写下来，我们才能继续调查。|Write down what you know so we can continue investigating.|เขียนสิ่งที่คุณรู้ไว้ เราจึงจะสอบสวนต่อได้
“结束啦！”“休息一下也好，你已经很累了嘛。”|“It is over!” “A rest would be good; you are already tired, after all.”|“เสร็จแล้ว!” “พักหน่อยก็ดี คุณเหนื่อยมากแล้วนี่นา”''',
'我所来了。|这是我所了解的情况。|所通常要求及物动词形成修饰语或名词性成分，不能直接套在来前。',
'嘛常带“这不是很明显吗”的语气，服务场景中可能显得不耐烦；不料较没想到书面。',312)
g(6,'固定短语','指东说西与反复思量','A这A那；左A右B',
'A这A那表示动作针对各种琐事，常有不满或忙乱感；左A右B通过对称方向词表示反复或多方尝试，例如左思右想、左顾右盼。',
'A这A那 spreads an action across assorted matters, often conveying fuss or complaint. 左A右B uses symmetrical directions for repeated thought or actions in several directions.',
'A这A那 บอกว่าทำกับเรื่องจุกจิกหลายอย่าง มักสื่อความยุ่งหรือรำคาญ 左A右B ใช้คำทิศสมมาตรแสดงการคิดซ้ำหรือพยายามหลายทาง เช่น 左思右想',
'''他刚到办公室就问这问那，想尽快熟悉情况。|As soon as he reached the office, he asked about everything to get familiar quickly.|มาถึงสำนักงานเขาก็ถามนั่นถามนี่ อยากคุ้นงานเร็ว ๆ
母亲忙着买这买那，为一家人的旅行做准备。|His mother was busy buying all kinds of things for the family trip.|แม่ยุ่งกับการซื้อนั่นซื้อนี่ เตรียมทริปครอบครัว
她左思右想，还是觉得应该当面道歉。|After thinking it over repeatedly, she still felt she should apologize in person.|เธอคิดแล้วคิดอีก ก็ยังเห็นว่าควรขอโทษต่อหน้า''',
'他左想右想了以后右思左想。|他左思右想以后做了决定。|常见四字格有固定搭配，勿随意交换内部用字。',
'A来A去侧重动作反复；A这A那侧重对象多；四字格应结合语体整体记忆。',312)
g(6,'固定短语','费力达成与结束争论','好（不）容易；那倒（也）是；算了；得了',
'好容易、好不容易都可表示经过困难才成功，不能机械按不字理解。那倒也是承认对方有理；算了表示放弃追究，得了可打断夸张或结束话题，语气需谨慎。',
'好容易 and 好不容易 can both mean “only after great difficulty.” 那倒也是 concedes a point. 算了 lets a matter go; 得了 can interrupt exaggeration or close a topic and may sound abrupt.',
'好容易 และ 好不容易 ต่างอาจหมายถึงกว่าจะสำเร็จก็ลำบาก 那倒也是 ยอมรับว่าอีกฝ่ายมีเหตุผล 算了 ปล่อยเรื่องไป และ 得了 หยุดคำพูดหรือปิดเรื่อง อาจฟังห้วน',
'''我们好不容易买到票，别再错过开场时间。|It took real effort to get tickets; do not miss the start now.|กว่าจะซื้อตั๋วได้ไม่ง่าย อย่าพลาดเวลาเริ่มอีก
“雨天走山路不安全。”“那倒也是，我们改期吧。”|“Mountain paths are unsafe in rain.” “That is true; let us change the date.”|“วันฝนตกเดินเขาไม่ปลอดภัย” “ก็จริงนะ เปลี่ยนวันกันเถอะ”
“我一定能一天学完！”“得了，先把这一章读完吧；旧计划算了。”|“I can finish everything in one day!” “Come on, finish this chapter first; forget the old plan.”|“ฉันเรียนหมดวันเดียวได้แน่!” “พอเถอะ อ่านบทนี้ให้จบก่อน แผนเก่าปล่อยไป”''',
'好不容易表示完全不容易成功，所以没成功。|好不容易才成功。|此固定短语强调费力后通常已经达成，不字不否定结果。',
'算了偏放弃某事；得了偏制止话语或动作。亲疏关系决定是否合适。',312)
g(6,'固定格式','零散分布与不一致','A一+量词，B一+量词；东一A，西一A',
'这类格式把不同方向、人物或位置的零星项目并列，突出分散、缺乏统一或纷乱。东一A西一A不必指真实东西方，常是修辞。',
'These frames distribute isolated contributions or items across people and places, emphasizing scatteredness or lack of unity. 东一A西一A need not refer to literal east and west.',
'โครงนี้แจกแจงสิ่งเล็ก ๆ ตามคนหรือจุดต่าง ๆ เพื่อเน้นความกระจัดกระจายหรือไม่เป็นระเบียบ 东一A西一A ไม่จำเป็นต้องหมายถึงทิศตะวันออกตะวันตกจริง',
'''开会时你一言我一语，主持人几次提醒大家轮流说。|At the meeting everyone spoke at once, and the chair repeatedly asked them to take turns.|ในการประชุมแต่ละคนพูดแทรกกัน ผู้ดำเนินการเตือนให้ผลัดกันพูดหลายครั้ง
资料东一张西一张地放着，找起来很费时间。|The papers were scattered here and there, making them time-consuming to find.|เอกสารวางกระจายแผ่นหนึ่งตรงนี้แผ่นหนึ่งตรงนั้น หาแล้วเสียเวลามาก
他东问一句西问一句，始终没有问到关键问题。|He asked disconnected questions here and there without reaching the key issue.|เขาถามทีละนิดอย่างกระจัดกระจาย แต่ยังไม่ถึงประเด็นสำคัญ''',
'东一我西一他问。|他东问一句西问一句。|格式围绕同类动作或对象展开，不能把任意代词插入固定位置。',
'一…一…也可有逐项整齐分配义；东…西…通常强调杂乱和分散。',312)
g(6,'固定格式','截止界限','到……为止',
'到……为止明确时间、位置或数量的终点；可回顾截至某时的结果，也可下达“做到这里就停”的指令。不能只接起点而不提供终点。',
'到…为止 sets an endpoint in time, place or quantity. It can summarize results up to a reference point or instruct someone to stop at a boundary.',
'到…为止 กำหนดจุดสิ้นสุดด้านเวลา สถานที่ หรือจำนวน ใช้สรุปผลจนถึงเวลาหนึ่งหรือสั่งให้หยุดที่ขอบเขตนั้น ต้องมีจุดสิ้นสุดชัดเจน',
'''到今天为止，我们已经收到三十份申请。|As of today, we have received thirty applications.|จนถึงวันนี้ เราได้รับใบสมัครสามสิบฉบับแล้ว
今天先读到第三章为止，不必继续往后看。|For today, read only through chapter three; you need not go further.|วันนี้อ่านถึงบทที่สามพอ ไม่ต้องอ่านต่อ
优惠到月底为止，请在此之前完成付款。|The discount lasts until the end of the month; pay before then.|ส่วนลดมีถึงสิ้นเดือน กรุณาชำระก่อนหน้านั้น''',
'从今天为止。|到今天为止。|为止标记终点，与到搭配；从标记起点。',
'截至今天与到今天为止近义，避免“截至到今天为止”的冗余堆叠。',312)
g(6,'固定格式','轮到自己承受与触发变化','X到Y头上来了；不X不……，一X……',
'X到Y头上来常表示责任、麻烦或批评落到某人身上，带鲜明情绪。不X不……一X……突出开始某动作后才出现的显著变化。',
'X到Y头上来 figuratively directs blame, trouble or responsibility onto someone. 不X不…一X… highlights a striking change that appears only once an action begins.',
'X到Y头上来 ใช้เชิงเปรียบว่าคำตำหนิ ปัญหา หรือความรับผิดตกมาถึงใคร 不X不…一X… เน้นว่าพอเริ่มทำจึงเกิดความเปลี่ยนแปลงเด่นชัด',
'''这明明不是我的失误，怎么又怪到我头上来了？|This clearly was not my error; why is the blame falling on me again?|นี่ไม่ใช่ความผิดฉันชัด ๆ ทำไมโยนความผิดมาที่ฉันอีก
平时不说不觉得，一说起家乡，她就红了眼眶。|She feels fine until her hometown is mentioned; then her eyes fill with tears.|ปกติไม่พูดก็ไม่รู้สึก พอพูดถึงบ้านเกิดเธอก็น้ำตาคลอ
这个箱子不搬不知道，一搬才发现底下漏了。|We did not realize it until we moved the box and found its bottom was leaking.|กล่องนี้ไม่ยกก็ไม่รู้ พอยกจึงพบว่าก้นรั่ว''',
'责任到头上他来。|责任落到他头上来了。|完整格式是“动作+到+某人+头上来”，注意语序。',
'头上在此是比喻位置；“一X才…”强调通过行动后获得新认识。',312)
g(6,'固定格式','惊讶责备的“好你个”','好你个X',
'好你个X用于面对熟人时表达突然的责备、惊讶或戏谑称赞，“好”不一定是真正褒义。使用依赖亲密关系和明显语境，正式交流应换成直接说明。',
'好你个X addresses someone with surprise, mock blame or playful praise. 好 is not necessarily positive; the frame relies on familiarity and a clear conversational context.',
'好你个X ใช้กับคนคุ้นเคยเพื่อแสดงความประหลาดใจ ตำหนิ หรือชมแบบหยอก 好 ไม่จำเป็นต้องมีความหมายบวก ควรใช้เมื่อความสัมพันธ์และบริบทชัด',
'''好你个小林，原来惊喜是你安排的！|Xiao Lin, you rascal—so you arranged the surprise!|เสี่ยวหลินตัวดี ที่แท้คุณจัดเซอร์ไพรส์นี่เอง
好你个调皮鬼，竟然把我的帽子藏起来了。|You little troublemaker—you actually hid my hat!|เจ้าตัวแสบ ถึงกับเอาหมวกฉันไปซ่อน
“好你个老朋友，回来也不提前说一声！”他笑着说。|“You old friend, coming back without telling me!” he said with a smile.|“เพื่อนตัวดี กลับมาก็ไม่บอกล่วงหน้า!” เขาพูดพร้อมหัวเราะ''',
'尊敬的经理，好你个领导。|尊敬的经理，您好。|好你个不是正式尊称，可能被理解为责备或冒犯。',
'“好一个…”可评价人或事；“好你个…”直接对听者说，态度更鲜明。',312)
g(6,'固定格式','偏偏在这个时候','早（也）不X，晚（也）不X',
'早不X晚不X常接“偏偏……”抱怨某事在最不合适的时刻发生，并不是客观列举早晚不发生的规律。X通常重复同一动作。',
'早不X晚不X usually leads into 偏偏 to complain that something happened at the worst possible moment. It is an evaluative frame, not a neutral timetable.',
'早不X晚不X มักตามด้วย 偏偏 เพื่อบ่นว่าเหตุเกิดในเวลาที่ไม่เหมาะที่สุด ไม่ใช่ตารางบอกว่าเช้าหรือเย็นไม่เกิด และมักซ้ำกริยาเดิม',
'''早不下雨晚不下雨，偏偏出门时下起雨来。|It had to start raining just as we went out!|ไม่ตกตอนไหน ดันมาตกตอนออกจากบ้านพอดี
早也不坏晚也不坏，打印机偏偏在交报告前坏了。|The printer chose the worst moment to break, right before the report was due.|เครื่องพิมพ์ไม่เสียเวลาอื่น ดันเสียก่อนส่งรายงาน
你早不说晚不说，怎么等到大家出发了才说？|Why did you wait until everyone had left to say it?|ไม่บอกตอนไหน ทำไมรอทุกคนออกเดินทางแล้วค่อยบอก''',
'早不下雨晚不刮风。|早不下雨晚不下雨，偏偏这时下。|该格式重复同一动作以突出时机，通常后接抱怨焦点。',
'一般“早上不下雨，晚上不下雨”是天气陈述；本格式需要出乎预期的时间焦点。',312)
g(6,'固定格式','看把人激动得','看/瞧+把+宾语（施事）+X得',
'看/瞧把……X得通过把字结构突出某人表现出的强烈状态，常带亲切感叹或调侃。“得”后可补描写，也可在语境明确时停顿省略。',
'看/瞧把…X得 exclaims over someone’s intense visible state, often affectionately or teasingly. A description may follow 得, or be left implied by an expressive pause.',
'看 หรือ 瞧把…X得 ใช้อุทานสภาพรุนแรงที่เห็นของใคร มักเอ็นดูหรือหยอก หลัง 得 อาจมีคำอธิบายต่อหรือเว้นไว้เมื่อบริบทชัด',
'''瞧把孩子乐得，连书包都忘了拿。|Look how delighted the child is—he even forgot his schoolbag.|ดูเด็กดีใจสิ ลืมหยิบกระเป๋าเรียนเลย
看把你急得，先喝口水再说。|Look how anxious you are; have some water before speaking.|ดูคุณร้อนใจขนาดนี้ ดื่มน้ำก่อนแล้วค่อยพูด
一提到旅行，瞧把她兴奋得，整晚都没睡好。|Mention travel and look how excited she gets—she could barely sleep all night.|พอพูดถึงเที่ยว ดูเธอตื่นเต้นสิ ทั้งคืนนอนไม่ค่อยหลับ''',
'看把他高兴的。|看把他高兴得！|此处用连接状态补语的得，不是定语助词的。',
'“把他急坏了”陈述致使结果；“瞧把他急得”着重当下可见状态和说话人反应。',312)
g(6,'固定格式','有现成条件却不利用','放着X不Y',
'放着X不Y强调已有可用的对象、机会或条件却不采取相应行动，常带不理解、责备或反问。X与Y必须存在自然的用途关系。',
'放着X不Y criticizes or questions the failure to use an available resource, opportunity or condition. The object and action must have a natural use relationship.',
'放着X不Y เน้นว่ามีสิ่ง โอกาส หรือเงื่อนไขพร้อมแล้วแต่ไม่ใช้ มักไม่เข้าใจหรือตำหนิ X กับ Y ต้องมีความสัมพันธ์ด้านการใช้งานตามธรรมชาติ',
'''放着电梯不坐，你为什么要扛着箱子爬楼？|Why carry the suitcase up the stairs when a lift is available?|มีลิฟต์ไม่ขึ้น ทำไมต้องแบกกระเป๋าขึ้นบันได
他放着稳定的工作不做，决定回乡种茶。|He gave up an available stable job and chose to return home to grow tea.|มีงานมั่นคงแต่เขาไม่ทำ ตัดสินใจกลับบ้านปลูกชา
放着这么好的资料不用，重新调查会浪费时间。|Not using such good available material and researching again would waste time.|มีข้อมูลดีขนาดนี้ไม่ใช้ ไปสำรวจใหม่ก็เสียเวลา''',
'放着没有资料不用。|放着现成的资料不用。|该格式预设X确实存在并可利用，不能同时否定其存在。',
'放着不是单纯表示物理放置，而是突出可利用条件与实际选择的矛盾。',313)
g(6,'固定格式','接受既成事实','X了就X了，（没）有……',
'X了就X了表示对已经发生的事不再追究或不必过分担心，后面常接“没什么关系”等安慰；不宜用来轻视需要承担责任的严重后果。',
'X了就X了 accepts a completed event and discourages further worry or blame, often followed by reassurance. Its appropriateness depends on the seriousness of the consequences.',
'X了就X了 ยอมรับเรื่องที่เกิดไปแล้วและชวนไม่ให้กังวลหรือตำหนิต่อ มักตามด้วยคำปลอบ ต้องดูความร้ายแรงของผล ไม่ควรใช้ปัดความรับผิดชอบ',
'''错过了就错过了，明天还有一场演出。|We missed it, but that is all right; there is another performance tomorrow.|พลาดก็พลาดไป พรุ่งนี้ยังมีการแสดงอีกรอบ
杯子碎了就碎了，人没受伤就好。|The cup is broken, but never mind; what matters is nobody is hurt.|แก้วแตกก็แตกไป ขอแค่ไม่มีใครบาดเจ็บก็พอ
话说了就说了，没什么可后悔的，接下来认真沟通。|What is said is said; there is no point regretting it—communicate carefully from now on.|พูดไปแล้วก็แล้วไป ไม่ต้องเสียใจ ต่อไปสื่อสารให้รอบคอบ''',
'明天迟到了就迟到了，没关系。|今天迟到了就迟到了，先把情况解释清楚。|该格式典型地接受已成事实；不应提前合理化可避免的问题。',
'“算了”可单独结束话题；该格式先复述已发生动作，再评价后果。',313)
g(6,'固定格式','同时否定与划清界限','这/那也不X，那/这也不Y；X归X，Y归Y；看你X的/瞧他X的',
'这也不X那也不Y表达多项不满或选择受限。X归X，Y归Y承认一方面但要求与另一方面分开；看你X的对对方表现作感叹，常用于亲近口语。',
'这也不X那也不Y lists multiple dissatisfactions. X归X，Y归Y separates two matters while acknowledging one. 看你X的 reacts to a person’s visible behavior in familiar speech.',
'这也不X那也不Y บอกความไม่พอใจหลายด้าน X归X，Y归Y ยอมรับด้านหนึ่งแต่แยกอีกด้าน และ 看你X的 แสดงปฏิกิริยาต่อท่าทีอีกฝ่ายในภาษาสนิท',
'''这也不满意，那也不愿意，你到底想选什么？|You are satisfied with neither this nor that; what exactly do you want?|นี่ก็ไม่พอใจ นั่นก็ไม่เอา ตกลงอยากเลือกอะไร
玩归玩，作业还是要按时完成。|Enjoy yourself, but homework still has to be finished on time.|เล่นก็เล่นไป แต่การบ้านยังต้องเสร็จตรงเวลา
看你急的，车还有二十分钟才开呢。|Look how worried you are; the train does not leave for another twenty minutes.|ดูคุณร้อนใจสิ อีกยี่สิบนาทีรถถึงจะออก''',
'工作归玩，朋友归工作。|工作归工作，朋友归朋友。|X归X，Y归Y通常重复同一词语，表示分别对待。',
'X是X可先作承认；X归X更强调分开处理。“看你急的”是口语感叹，勿泛化为得字补语规则。',313)
g(6,'句子成分·补语','透了：彻底程度','动词/形容词+透+了',
'透了作程度补语表示达到彻底或极端程度，常见于湿透、熟透、糟透、恨透等。可搭配的动词形容词受词义限制，不能所有程度高都加透。',
'透了 intensifies a state to completeness or an extreme, as in 湿透, 熟透, 糟透 and 恨透. Lexical restrictions prevent attaching it to every adjective.',
'透了 เป็นส่วนเสริมระดับหมายถึงถึงที่สุดหรือทั่วถึง เช่น 湿透 熟透 糟透 恨透 แต่ต้องดูความหมายคำ ไม่ใช่เติมหลังคำคุณศัพท์ใดก็ได้',
'''伞被风吹翻了，我的外套全湿透了。|The wind turned my umbrella inside out, and my coat was soaked through.|ลมพัดร่มพลิก เสื้อคลุมฉันเปียกโชกหมด
西红柿已经熟透了，今天就得做汤。|The tomatoes are fully ripe and should be made into soup today.|มะเขือเทศสุกงอมแล้ว ต้องทำซุปวันนี้
连续几次失约让她失望透了。|Repeatedly breaking appointments left her utterly disappointed.|ผิดนัดหลายครั้งทำให้เธอผิดหวังอย่างที่สุด''',
'我高兴透了考试。|我对考试结果满意极了。|透的搭配受习惯限制，程度表达应选择自然语块；宾语不能随意接在透了后。',
'湿透了强调遍及内部；很湿只表高程度。透也能作实义动词，如透过窗户。',313)
g(6,'特殊句型','非生物主语与施事宾语的把字句','主语（非生物体）+把+宾语+动词+其他成分；主语+把+宾语（施事）+动词+其他成分',
'把字句主语不一定是有意志的人，风、消息等也能造成结果。宾语有时是后面状态的体验者或施事，如把他急得……，需从结果关系理解。',
'A 把 subject can be a non-living cause such as wind or news. Its object may be the experiencer or actor of a following state, as in 把他急得, so interpretation follows causal relations.',
'ประธานประโยค 把 ไม่จำเป็นต้องเป็นคน ลมหรือข่าวก็ทำให้เกิดผลได้ กรรมอาจเป็นผู้รู้สึกหรือผู้กระทำในสภาพถัดไป เช่น 把他急得 จึงต้องดูความสัมพันธ์ของผล',
'''一阵大风把院子里的树枝吹断了。|A strong gust broke the branches in the courtyard.|ลมแรงพัดกิ่งไม้ในลานหัก
这个消息把大家都惊得说不出话来。|The news left everyone too shocked to speak.|ข่าวนี้ทำให้ทุกคนตกใจจนพูดไม่ออก
孩子迟迟没回家，把父母急得团团转。|The child's failure to return home left the parents pacing anxiously.|ลูกยังไม่กลับบ้าน ทำให้พ่อแม่ร้อนใจจนเดินวนไปมา''',
'大风把树枝吹。|大风把树枝吹断了。|把字句需交代对象受到的具体影响，补出结果断了。',
'“父母催孩子”中父母是主动施事；“把父母急得…”中父母是情绪体验者。',313)
g(6,'复句·并列选择','交替状态与明确二选一','一时……一时……；要么……，要么……',
'一时……一时……描写不同状态在一个时间段内交替出现；要么……要么明确提出选项，通常要求在其中作选择，语气比或者更鲜明。',
'一时…一时… alternates states within a period. 要么…要么 sets explicit alternatives, generally inviting a choice more forcefully than neutral 或者.',
'一时…一时… บอกสภาพสลับกันในช่วงหนึ่ง 要么…要么 เสนอทางเลือกชัดและมักให้เลือกอย่างใดอย่างหนึ่ง น้ำเสียงหนักกว่า 或者',
'''山里的天气一时晴一时阴，很难决定什么时候拍照。|Mountain weather alternates between sun and cloud, making it hard to decide when to take photos.|อากาศบนเขาเดี๋ยวแดดเดี๋ยวครึ้ม ตัดสินใจถ่ายรูปยาก
他一时想留下，一时又想回家，迟迟拿不定主意。|He alternates between wanting to stay and go home, unable to decide.|เขาเดี๋ยวอยากอยู่ เดี๋ยวอยากกลับ ตัดสินใจไม่ได้สักที
要么今天确认人数，要么取消订餐，不能一直拖。|Either confirm the headcount today or cancel the catering; we cannot keep delaying.|ไม่ยืนยันจำนวนคนวันนี้ก็ยกเลิกอาหาร จะยืดไปเรื่อยไม่ได้''',
'要么去，要不然要么不去。|要么去，要么不去。|对称选择用两次要么，不混入否则义的要不然。',
'一会儿…一会儿…也可交替，常更口语；要么与要不的口语选择义接近。',313)
g(6,'复句·转折条件','简洁让步与全称条件','虽……，但/可/却/也……；凡是……，都……',
'虽比虽然简洁，常见于书面让步，后接但、可、却或也。凡是提出覆盖所有符合条件对象的全称判断，后用都呼应，范围必须明确。',
'虽 is a concise, often formal concession paired with 但/可/却/也. 凡是 introduces a universal condition, with 都 covering every member that satisfies it.',
'虽 เป็นรูปย่อของ 虽然 มักใช้ในภาษาเขียนร่วมกับ 但 可 却 或 也 ส่วน 凡是 ตั้งเงื่อนไขครอบคลุมทุกสมาชิกที่เข้าเกณฑ์แล้วใช้ 都 รับ',
'''这项任务虽难，却并非没有办法完成。|Although this task is difficult, it is not impossible to finish.|งานนี้แม้ยาก แต่ไม่ได้หมายความว่าไม่มีวิธีทำให้เสร็จ
房间虽小，也容得下两张书桌。|The room is small, but it can still hold two desks.|ห้องแม้เล็ก แต่ยังวางโต๊ะเขียนหนังสือได้สองตัว
凡是参加活动的人，都需要提前登记联系方式。|Everyone participating in the activity must register their contact details in advance.|ทุกคนที่เข้าร่วมกิจกรรมต้องลงทะเบียนข้อมูลติดต่อก่อน''',
'凡是他昨天来了，都要登记。|凡是昨天来过的人，都要登记。|凡是通常引出一类符合条件的对象，避免不完整的单人事件结构。',
'凡是比只要更强调对象范围全覆盖；只要更强调充分条件关系。',313)
g(6,'复句·条件','除非：唯一例外或必要条件','除非……，才……；除非……，否则/不然……',
'除非……才……把前项限定为后项成立的必要条件；除非……否则……表示只有出现该例外，才不发生否则后的结果。否定范围要结合全文还原。',
'除非…才… makes the first clause necessary for the second. 除非…否则… identifies the sole exception that avoids the stated consequence; carefully reconstruct the scope of any negatives.',
'除非…才… ระบุเงื่อนไขจำเป็นก่อนผลจะเป็นจริง 除非…否则… บอกข้อยกเว้นเดียวที่หลีกเลี่ยงผลหลัง 否则 ได้ ต้องตรวจขอบเขตปฏิเสธให้ดี',
'''除非拿到书面许可，我们才可以进入实验室。|We may enter the laboratory only if we receive written permission.|เราจะเข้าห้องทดลองได้ก็ต่อเมื่อได้รับอนุญาตเป็นลายลักษณ์อักษร
除非你提前预约，否则今天很难见到医生。|Unless you booked in advance, it will be hard to see the doctor today.|หากไม่ได้จองล่วงหน้า วันนี้จะพบหมอได้ยาก
除非出现严重天气，不然比赛将按计划进行。|Unless severe weather occurs, the competition will go ahead as planned.|เว้นแต่เกิดอากาศร้ายแรง การแข่งขันจะดำเนินตามแผน''',
'除非有票，就可以进。|除非有票，才可以进。|除非强调必要条件，典型呼应词是才；充分条件用只要…就…。',
'只要A就B表示A足以带来B；除非A才B表示没有A不能B，但A未必保证B。',313)
g(6,'复句·让步目的','就算与以便','就算……，也……；……，以便……',
'就算在口语中提出让步假设，后项仍然不变。以便引出为方便后续行动而设的目的，常用于说明、通知等正式文字，后面不能只是已发生的结果。',
'就算 introduces a conceded hypothetical condition while preserving the result. 以便 formally states a purpose that facilitates a later action, common in instructions and notices.',
'就算 ตั้งสมมติฐานแบบยอมให้แต่ผลยังเดิม ส่วน 以便 เป็นภาษาเป็นทางการบอกจุดประสงค์เพื่อให้งานต่อไปสะดวก มักพบในคำชี้แจงและประกาศ',
'''就算最后没有获奖，这次合作也很有价值。|Even if we do not win an award, this collaboration is valuable.|แม้สุดท้ายไม่ได้รางวัล ความร่วมมือนี้ก็มีคุณค่า
请留下准确的邮箱，以便我们及时发送结果。|Please leave an accurate email address so we can send the results promptly.|กรุณาทิ้งอีเมลที่ถูกต้อง เพื่อให้เราส่งผลได้ทันเวลา
就算路线临时改变，也请提前通知，以便大家调整行程。|Even if the route changes at short notice, please inform us beforehand so everyone can adjust.|แม้ต้องเปลี่ยนเส้นทางกะทันหัน ก็ควรแจ้งล่วงหน้าเพื่อให้ทุกคนปรับแผน''',
'他已经迟到了，以便错过会议。|他提前出发，以便按时参加会议。|以便表达预期目的，不能用于连接已发生的不利结果。',
'以便较好让正式；就算较即使口语。目的是否实现仍要看后续事实。',313)

OFFICIAL_PACKAGE = 'https://hsk-sample-1409982902.cos.ap-beijing.myqcloud.com/HSK3.0.zip'
OFFICIAL_LANDING = 'https://www.chinesetest.cn/hsk?lang=cn'

def source(page):
    return dict(id='hsk-2026-structure-samples',pdfPage=page,printedPage=page-1,
                title='新版HSK（1-6级）考试结构与样题示例',kind='user-provided-official-pdf')

def part(name,count,description,*tips):
    return dict(name=name,count=count,description=description,tips=list(tips))

def writing(id,title,prompt,minChars,outline,checklist,page,**extra):
    return dict(id=id,title=title,prompt=prompt,minChars=minChars,outline=outline,
                checklist=checklist,sourceKind='official-sample',source=source(page),**extra)

exams = [
dict(level=4,title='HSK四级：结构与备考',totalQuestions=70,totalMinutes=85,
    sections=[
        dict(name='听力',count=32,minutes=20,parts=[
            part('第一部分·对话理解',14,'1—14题：根据对话选择答案；样题含短对话和较长对话。','先看选项识别人物、地点或原因。','听到近义表达时注意题干问的对象。'),
            part('第二部分·语段理解',18,'15—32题：根据语段作答，既有一段一问，也有一段多问。','记录人物意图、要求和转折后的信息。','多问语段先区分每一问的关注点。')]),
        dict(name='阅读',count=32,minutes=30,parts=[
            part('第一部分·选词填空',10,'33—42题：在句子或对话中选择适当词语。','先判断词性，再检查搭配与逻辑。'),
            part('第二部分·阅读理解',15,'43—57题：阅读短文并选择正确答案。','先定位依据，再排除文中没有的信息。'),
            part('第三部分·语句填空',7,'58—64题：根据上下文选句填入空白。','检查代词指代、连接词与话题顺序。')]),
        dict(name='写作',count=6,minutes=25,parts=[
            part('第一部分·看图用词造句',5,'65—69题：结合图片，使用指定词语写句子。','必须用给定词语，句意与图一致。','用完整句，避免只列名词。'),
            part('第二部分·短文',1,'70题：根据题目要求写不少于80字的短文。','预留检查时间。','短文要回应题目，不能只写无关的背诵内容。')])],
    writingTasks=[
        writing('w4-picture','看图用“结账”造句','请根据图片，用“结账”写一个句子。',0,
            ['观察顾客与收银员的互动。','确定人物、动作和付款方式。','把“结账”自然放入完整句子。'],
            ['使用了指定词“结账”。','句子符合收银场景。','主谓关系完整，标点正确。'],27,
            image='/images/exams/hsk4-picture-word.png',imageAlt='顾客在收银台与工作人员结账，指定词：结账',
            referenceAnswer='我没带现金，请问能用信用卡结账吗？',suggestedMinutes=6),
        writing('w4-trip','最难忘的一次旅行','请写一篇不少于80字的短文，介绍一下你最难忘的一次旅行。',80,
            ['开头交代时间、地点和同行者。','选择一次有转折或细节的经历，不必罗列全部行程。','说明为什么难忘，以及自己的感受。'],
            ['达到80字最低要求。','有明确的一次旅行。','经过与感受都写到。','连接词清楚，时态和指代一致。'],27,suggestedMinutes=16)],
    tips=['总时长约85分钟，包含填写个人信息及答题卡等时间；分项作答约75分钟。','写作25分钟可先用约6分钟完成五句，再用约16分钟写短文，余下检查；这是练习建议。','听力样题以文字稿学习，不代替听力录音练习。'],source=source(21)),
dict(level=5,title='HSK五级：结构与备考',totalQuestions=72,totalMinutes=110,
    sections=[
        dict(name='听力',count=35,minutes=25,parts=[
            part('第一部分·对话理解',19,'1—19题：根据对话回答单题或多题。','区分说话人评价与客观事实。','留意解释、建议和否定转折。'),
            part('第二部分·语段理解',16,'20—35题：根据较完整语段作答。','按事件顺序记人物做法及结果。','题目可能要求概括，不只是复述一个词。')]),
        dict(name='阅读',count=35,minutes=35,parts=[
            part('第一部分·综合填空',10,'36—45题：根据语篇选择词语或短语。','检查词语搭配及段落逻辑。'),
            part('第二部分·段落排序',10,'46—55题：给段落排序；样题由五段构成一个完整故事。','找不依赖前文的起始段。','用代词、重复名词、因果和问答承接确定顺序。'),
            part('第三部分·阅读理解',15,'56—70题：阅读较长文本并作答。','区分作者观点、例子作用与细节事实。')]),
        dict(name='写作',count=2,minutes=40,parts=[
            part('第一部分·四图故事',1,'根据四张图写不少于100字的作文。','四幅图的关键事件都要进入叙事。','人物指代一致，按发展顺序连接。'),
            part('第二部分·主题作文',1,'根据题目要求写不少于200字的作文。','写具体经历和感受。','列提纲后再写，避免结尾突然中断。')])],
    writingTasks=[
        writing('w5-pictures','李明和伙伴们的故事','请根据下面四张图，写一篇不少于100字的作文，写出发生在李明和伙伴们身上的故事。',100,
            ['先看四幅图的共同人物、地点与变化。','按图序写出同行、发现和处理垃圾等关键行动。','观察后两幅图的人物动作与反应，连接出合理结局。','用一两句感受收束，不替代图中事件。'],
            ['达到100字最低要求。','四幅图均有对应信息。','李明和伙伴们的指代清楚。','没有把自己推测的细节当作官方参考答案。'],35,
            image='/images/exams/hsk5-four-pictures.png',imageAlt='官方四图故事：三位伙伴在林间活动并处理垃圾，随后出现不同的行为和反应',suggestedMinutes=15),
        writing('w5-attempt','一次尝试','尝试可能会成功，也可能会失败，但不去试一试就永远不会成功。请写一篇不少于200字的作文，分享你曾经做过的一次尝试，以及你尝试后的感受。',200,
            ['介绍想尝试的事和原因。','写准备、困难以及如何应对。','交代结果，成功或失败都可以。','以具体收获说明尝试后的感受。'],
            ['达到200字最低要求。','围绕一次尝试展开。','有过程、结果及感受。','感受与具体事件有联系。'],35,suggestedMinutes=21)],
    tips=['总时长约110分钟，包含填写个人信息及答题卡等时间；分项作答约100分钟。','排序不是给五句随意排列：先识别开头，再确认段间承接链。','写作40分钟可约15分钟写图画、21分钟写主题，余下检查；这是练习建议。'],source=source(28)),
dict(level=6,title='HSK六级：结构与备考',totalQuestions=82,totalMinutes=125,
    sections=[
        dict(name='听力',count=40,minutes=30,parts=[
            part('第一部分·语段概括',8,'1—8题：听语段并选择符合内容的概括。','选择中心信息，避免被孤立细节吸引。'),
            part('第二部分·语段理解',20,'9—28题：根据语段回答多个问题。','区分定义、例证、原因与结论。'),
            part('第三部分·访谈理解',12,'29—40题：根据较长访谈作答。','追踪每个问题对应的回答。','留意被访者观点与主持人的提问不一定一致。')]),
        dict(name='阅读',count=40,minutes=40,parts=[
            part('第一部分·综合填空',10,'41—50题：在语篇中选择恰当词语。','考察搭配、语体与上下文语义。'),
            part('第二部分·语句填空',10,'51—60题：从选项中选句填回语篇；样题含多余选项。','同时检验空格前后；别只依赖一个关键词。'),
            part('第三部分·阅读理解',20,'61—80题：阅读较长文章，判断细节、推断及观点。','对“所有、已经、仅仅”等范围词逐一核对。')]),
        dict(name='写作',count=2,minutes=45,parts=[
            part('第一部分·应用文',1,'根据情境写不少于150字的实用文本。','满足对象、目的与信息要点。','称呼、语气和格式应适合文本类型。'),
            part('第二部分·议论文',1,'根据话题写不少于300字的作文。','明确立场，提供理由与具体例证。','可讨论反方或条件限制，再回到结论。')])],
    writingTasks=[
        writing('w6-roommate','发布招租信息','你租了一套两居室的房子，现在需要在网上发布一则信息，找一名室友跟你合租，发布的内容包括你对室友的要求、房间设施等。请根据要求，写一则招租信息，字数不少于150字。',150,
            ['标题说明合租或招室友。','介绍房间、公共设施和生活环境。','提出作息、卫生、沟通等合理要求。','补充租金安排、入住时间与联系方法等实用信息。'],
            ['达到150字最低要求。','明确两居室合租情境。','房间设施和室友要求均已写到。','信息条理清晰，语气适合公开发布。'],44,suggestedMinutes=17),
        writing('w6-science','科技与人的全面发展','科技极大地改变了我们的生活方式，你觉得科学发展是会促进还是抑制人的全面发展？请就这个话题谈谈你的观点，字数不少于300字。',300,
            ['开头界定自己的观点，可提出条件性的判断。','选学习、工作、交往等角度论证。','用具体例子说明科技怎样产生影响。','回应可能的风险或反方意见。','结尾总结并提出合理使用科技的条件。'],
            ['达到300字最低要求。','明确回应促进或抑制的问题。','理由与例子支撑同一立场。','讨论风险时不与结论自相矛盾。','段落之间有逻辑连接。'],44,suggestedMinutes=24)],
    tips=['总时长约125分钟，包含填写个人信息及答题卡等时间；分项作答约115分钟。','应用文先确保关键信息齐全，再修饰语言；议论文先确立论点再展开。','写作45分钟可约17分钟写应用文、24分钟写议论文，余下检查；这是练习建议。'],source=source(36))]

oral_prompts={
4:['如果给你七天假，你打算怎么安排？','刚到一个新公司工作时，为了使自己更快适应环境，你会怎么做？'],
5:['你认为互联网对你的生活产生了哪些影响？','人们常说：“活到老，学到老。”你是怎么理解这句话的？请谈谈你的看法。'],
6:['你觉得自己和父母那一代人有什么相同和不同的地方？','有人说“最好的投资就是投资自己”，你赞成这个观点吗？请说明理由。']}
for exam in exams:
    level=exam['level']
    exam['oral']=dict(status='verified-official',title=f'HSK（{level}级）口语',totalQuestions=5,
        totalMinutes=20 if level==4 else 23,preparationMinutes=10,
        note='单独依据官方HSK3.0样题包中的对应级别口语样卷核验；44页笔试结构与样题未包含口语。此站不提供样卷录音或自动口语评分。',
        parts=[dict(name='听后复述',count=2,answerSeconds=40 if level==4 else 90,tips=['把握人物、事件、原因与结果。','用自己的话保持信息完整，不追求逐字背诵。']),
               dict(name='看图说话',count=1,preparationSeconds=180,answerSeconds=120,tips=['观察主体、场景、动作和关系。','组织开头、发展与结尾，避免只列画面名词。']),
               dict(name='回答问题',count=2,preparationSeconds=210,answerSeconds=120 if level==4 else 150,tips=['先直接回答，再给理由、例子与总结。','每题准备时间3.5分钟；答题时间按对应级别。'])],
        samplePrompts=oral_prompts[level],source=dict(id=f'hsk3-official-oral-{level}',url=OFFICIAL_PACKAGE,
             landingUrl=OFFICIAL_LANDING,localFile={4:'sample-3.pdf',5:'sample-1.pdf',6:'sample-2.pdf'}[level],pdfPages=[1,2],checkedAt='2026-12-04'))

questions=[]
def q(level,type,prompt,options,answer,explanation,related='',passage=None,page=None,image=None):
    seq=1+sum(r['level']==level for r in questions)
    row=dict(id=f'q{level}-{seq:03}',level=level,type=type,prompt=prompt,
             options=options.split('|') if isinstance(options,str) else options,answer=answer,
             explanation=explanation,relatedIds=[r['id'] for r in grammar if r['level']==level and related and related in r['title']],
             sourceKind=('adapted-sample' if any(marker in prompt for marker in ('改编','改为')) else 'official-sample') if page else 'original')
    if passage: row['passage']=passage
    if page: row['source']=source(page)
    if image: row['image']=image
    questions.append(row)

# Original exercises have individually authored contexts and distractors.
q(4,'grammar','她怕从高处往下看，所以一直不（　）坐过山车。','敢|故意|互相|至少',0,'“不敢”表示因害怕而不做某事；故意、互相和至少都不符合这里的句法与语义。','敢')
q(4,'vocabulary','图书馆九点关门，现在八点五十，走过去只要五分钟，还（　）还书。','来得及|来不及|用完了|迟到了',0,'还剩十分钟，路程五分钟，时间足够，所以用“来得及”；“来不及”与题中时间条件相反。','时间够不够')
q(4,'grammar','这次报名费（　）要两百元，可能还要加材料费。','至少|至多|仅仅|全',0,'“至少”给出两百元这个下限，后面还可能增加；至多是上限，仅仅表示只有，均不符合。','总量')
q(4,'grammar','选择最自然、语序正确的一句。','请把这封邮件再检查一遍。|请这封邮件把再检查一遍。|请把再检查这封邮件一遍。|请把这封邮件检查再一遍。',0,'把后先放被处理的对象“这封邮件”，再放副词与动作，动量补语“一遍”跟在动词后。','把字句：')
q(4,'grammar','如果明天有雨，活动就改到室内。用哪组词替换，基本意思不变？','要是……就……|既然……就……|尽管……但是……|不仅……而且……',0,'原句是假设条件，不是已知事实、让步或递进；因此“要是……就……”最合适。','条件')
q(4,'grammar','（　）坐哪班车，我们（　）能在中午前到。','无论／都|因为／也|虽然／就|既然／却',0,'“哪班车”表示任意选择，需用“无论……都……”表达条件变化而结果不变。','条件')
q(4,'vocabulary','十年没见面，他（　）一眼就认出了我，真让我意外。','竟然|从来|按时|互相',0,'“真让我意外”提示出乎预期，用“竟然”。从来不能自然修饰这里单次完成事件，按时和互相不符。','语气')
q(4,'grammar','“我不是不想参加，而是那天要上班。”这句话的意思是：','我想参加，但时间冲突。|我不喜欢这个活动。|我已经参加完了。|我不知道活动的时间。',0,'“不是……而是……”在这里纠正“不想参加”的推测，真实障碍是那天上班。','并列')
q(4,'reading','小陈为什么改走大路？','大路虽然远一点，但更安全。|小路被他忘记了。|大路完全不用走路。|朋友住在大路旁边。',0,'原文明确比较了距离与安全性，最终选择依据是“大路灯亮、人多”，不是忘路或朋友位置。',passage='小陈下班时天已经黑了。小路能节约十分钟，可是没有路灯。大路远一点，却灯亮、人多。他想了想，决定走大路回家。')
q(4,'reading','根据通知，读者应当怎么做？','周六以前取回预约书。|周六下午去旧楼借书。|周日到旧馆自习。|搬馆后再归还到期书。',0,'通知要求周六前领取预约书；旧楼周六起暂停服务，其他选项与通知不符。',passage='图书馆本周六开始搬家，旧楼暂停服务三天。已到馆的预约书请在周六以前领取；搬家期间到期的图书可延后三天归还。新馆周二开放。')
q(4,'grammar','“跟去年相比，今年卖出的书增加了一倍。”去年一百本，今年是：','两百本|一百零一本|三百本|五十本',0,'在原来一百本的基础上增加一百本，也就是增加一倍，结果为两百本。','概数')
q(4,'ordering','把下面三段排成自然的办事顺序。',[
'最后，她拿着新卡顺利借到了书。',
'小周发现借书证丢了，先到服务台说明情况。',
'工作人员核对了她的证件，随后补办了一张新卡。'],[1,2,0],
'先出现丢证问题和小周本人，再由工作人员补卡，“最后”对应解决后的结果，顺序为B→C→A。')

q(5,'grammar','看到小孩突然跑向马路，司机（　）踩下刹车。','连忙|曾经|渐渐|通常',0,'突发危险要求立即反应，连忙最合适；曾经、通常不叙述此次即时反应，渐渐与突然危险不符。','持续、过去')
q(5,'vocabulary','桌上这些表格已经填过，你（　）再抄一份，只需签字。','用不着|来不及|不得了|说不定',0,'“只需签字”表明重抄没有必要，故选用不着；并非时间不够或程度过高。','不得了')
q(5,'grammar','“他不但没有生气，反而笑了。”说话人原来可能预期什么？','他会生气。|他一定会笑。|他没有听见。|他已经离开。',0,'反而表示与预期相反的结果；前项否定了“生气”，因此原先可能认为他会生气。','出乎预期')
q(5,'grammar','哪一句最适合用于解释改版以来的变化？','自网站改版以来，访问人数持续增加。|自明天改版以来，人数增加了。|从网站来看以来，人数增加。|网站以来改版，人数增加。',0,'“自……以来”以过去事件作起点，后面说明延续至今的变化；其他选项有未来起点或语序错误。','观察角度')
q(5,'grammar','天气冷，请把窗户关上，别让孩子继续冻（　）。','下去|起来|过来|回来',0,'继续保持受冻状态用“冻下去”；起来偏开始，过来偏恢复，回来为返回，不符合延续义。','趋向')
q(5,'vocabulary','这家店换了菜单，服务（　）没有改善，还比以前更慢。','根本|亲自|刚好|通常',0,'根本与没有搭配，加强完全未改善的否定判断。亲自要求行动者本人，刚好与后句评价不符。','判断')
q(5,'grammar','（　）航班突然取消，我们（　）改坐夜班火车。','万一／就|尽管／才|不但／也|自从／却',0,'“突然取消”作为需要预案的意外情况，万一……就……最合适。其余配对不能表达该假设关系。','假设')
q(5,'grammar','“他读书读得废寝忘食。”得后面的部分主要说明：','读书达到的状态或程度。|书的数量。|买书的地点。|动作发生的年份。',0,'“废寝忘食”是得后状态补语，描述投入程度，既不表示宾语数量，也不表示时间地点。','得字')
q(5,'reading','作者为什么建议保留少量纸质地图？','手机可能没电，纸质地图可作备用。|纸质地图一定比手机准确。|手机地图已经不能使用。|纸质地图完全不需要识别能力。',0,'文章认可电子地图方便，只因电量和信号可能失效而建议备用，没有作出其他绝对判断。',passage='电子地图能显示实时交通，对出行很有帮助。但在山区，信号可能中断，手机也可能没电。出发前保存离线地图、带上充电设备，并保留一张主要路线的纸质地图，会更稳妥。')
q(5,'reading','这段话主要强调什么？','明确分工后仍需定期沟通。|每个人只需完成自己的任务。|分工越细，项目一定越成功。|开会越多，效率一定越高。',0,'转折后的重点是“定期交流”，目的是及时发现接口问题；文章未承诺细分或多开会一定成功。',passage='小组项目开始时，大家把任务分得很细，以为各自完成就可以了。可合并材料时才发现，数据口径不同，章节也互相矛盾。后来大家每周用十五分钟交流进展，问题反而能尽早解决。')
q(5,'ordering','给五段排序，组成完整的修书故事。',[
'他按照老师傅的建议，用薄纸修好了破口。',
'这本书后来回到了书架上，封面仍旧旧着，书页却能正常翻阅了。',
'小许在旧书摊买到一本缺页的旅行日记，想把它修好。',
'可他不知道该用什么材料，于是带着书去请教修书师傅。',
'老师傅先检查纸张，告诉他不能使用太硬、太厚的纸。'],[2,3,4,0,1],
'先交代小许得到旧书及目标，再出现材料难题和请教，师傅提出建议后才有“按照建议”修补，最后回到书架。顺序C→D→E→A→B。')
q(5,'grammar','“她比我早到了十分钟。”改成省略比的差量结构，应选：','她早到我十分钟。|她早十分钟到我。|她十分钟早到我。|她到早我十分钟。',0,'差量结构为A+形容词性比较谓语+比较对象+数量，“她早到我十分钟”表示比我早到十分钟。口语更常保留“比”。','连动、差量')

q(6,'grammar','“有经验的人未必能避免所有错误。”与原意最接近的是：','经验不保证完全不犯错。|有经验的人一定会犯错。|有经验的人从不犯错。|经验完全没有价值。',0,'未必只否定必然关系，保留可能性，不能推出一定犯错或经验无价值的结论。','未必')
q(6,'grammar','除非取得书面许可，（　）可以进入档案室。','才|却|反而|甚至',0,'除非……才……说明许可是进入的必要条件；这里不表达转折或递进。','除非')
q(6,'vocabulary','他找了整整一下午，（　）在旧外套里找到了钥匙。','总算|一向|未必|不时',0,'长时间寻找后终于得到期望结果，符合总算。其他选项不能表达这一完成结果及过程评价。','巧合')
q(6,'grammar','请登记准确地址，（　）快递员顺利送达。','以便|不料|至于|凡是',0,'登记地址的目的是方便投递，用以便；不料是意外，至于是话题转换，凡是是全称条件。','就算')
q(6,'vocabulary','她本想提前半小时到，（　）列车临时停运了。','不料|总之|所|一同',0,'后项是未料到的情况，使原计划受阻，用不料连接最恰当；其他选项不能表达意外转折。','意外')
q(6,'grammar','“放着现成的资料不用，偏要重新调查。”说话人主要表达：','认为已有资源应当得到利用。|认为资料根本不存在。|认为所有调查都毫无价值。|要求把资料放到桌上。',0,'放着X不Y以X已经存在可用为前提，评价其未被利用；并不是简单的物理放置指令。','有现成')
q(6,'grammar','选择适合正式通知的一句。','活动将于下周一在会议中心举行。|活动将嘛下周一在会议中心举行。|好你个活动，下周一举行。|人家活动啦下周一举行。',0,'于引出正式时间，整句符合通知语体；嘛、好你个和人家自指等口语形式不适合此处。','正式时间')
q(6,'grammar','“凡是通过审核的申请，都进入下一轮。”能够确定的是：','每份通过审核的申请都进入下一轮。|只有第一份申请进入下一轮。|未通过审核的申请都进入下一轮。|所有申请都已通过审核。',0,'凡是……都……覆盖满足“通过审核”的每份申请，不能扩大为所有申请都已通过。','简洁让步')
q(6,'reading','作者对远程办公的态度是：','应按任务特点和沟通需要安排。|所有岗位都应完全远程。|只要远程就一定降低效率。|面对面沟通已经没有意义。',0,'文章同时讨论专注任务和协作任务，并建议依据任务安排，态度是有条件的选择而非绝对肯定或否定。',passage='远程办公节约通勤时间，也给需要长时间独立思考的人创造了条件。但讨论复杂方案时，反复在线留言可能不如当面交流有效。与其争论哪种方式绝对更好，不如根据任务安排工作地点，并约定必要的沟通时段。')
q(6,'reading','根据文章，评价项目效果应注意什么？','比较相近条件下的指标，并考虑其他因素。|看到人数增加就断定完全成功。|只看宣传材料里的最高数字。|忽略原来的基础和外部环境。',0,'文章指出数字变化可能受多因素影响，要求有可比基线和补充信息，不允许将相关性直接当作唯一因果。',passage='某项目实施后，参加人数明显增加，但这并不自动证明增长全部来自项目本身。同期交通改善、场地扩建也可能发挥作用。评估时既要比较相近条件下的指标，也要了解参与者的实际体验。')
q(6,'ordering','排列下面四段，形成论证连贯的短文。',[
'因此，规则的目标应是让信息使用更可信，而非仅增加手续。',
'信息共享能够减少重复劳动，许多机构因而希望扩大共享范围。',
'要解决这一矛盾，就需要说明数据从哪里来、谁能访问以及错误如何修正。',
'然而，如果来源不清、责任不明，共享也可能传播错误，甚至损害个人权益。'],[1,3,2,0],
'先提出共享的益处与愿望，再以然而提出问题，“这一矛盾”承接前两段，最后因此总结规则目标。B→D→C→A。')
q(6,'grammar','“即使工具更先进，也不能替代人的判断。”换成六级让步格式，最合适的是：','就算工具更先进，也不能替代人的判断。|除非工具更先进，都不能替代人的判断。|凡是工具更先进，却不能替代人的判断。|以便工具更先进，也不能替代人的判断。',0,'就算……也……与即使……也……都保持假设让步关系；其他连接词表达必要条件、全称条件或目的。','就算')

# Provided official samples are attributed at question level. Listening passages
# are deliberately not used as simulated audio questions.
q(4,'reading','官方阅读样题：记课堂笔记的好处是：','练习汉字|加强理解|便于预习|能发现错误',1,
'原文明说“加强我们对知识内容的理解”；“便于期末复习”不能偷换为“便于预习”。',passage='记课堂笔记有很多好处，它不仅可以加强我们对知识内容的理解，还可以帮我们快速弄清学习的重点与难点，便于期末复习。',page=25)
official4='小谢，我了解了一下你目前的情况。考虑到你刚进我们公司，缺少这方面的经验，所以我打算让你去市场部，从基础学起，慢慢积累经验。明天上午，张经理会向你详细介绍市场部的工作内容，你有任何问题都可以问他。'
q(4,'reading','官方阅读样题：小谢将去：','市场部|管理部|信息部|广告部',0,'原文“我打算让你去市场部”直接说明将去的部门，不能依据其他部门的名称联想作答。',passage=official4,page=25)
q(4,'reading','官方阅读样题：说话人让小谢去那个部门，是为了让他：','整理文件|积累经验|招聘新人|证明自己',1,'原文明确说“从基础学起，慢慢积累经验”，因此目的为积累经验。其余任务没有出现。',passage=official4,page=25)
q(4,'reading','官方语句填空改为单空练习：括号处选什么？','可以选择网购|而且服务也值得一提|不光有“休息区”',1,'下文依次介绍试吃、网购和建议区等服务，故先用“而且服务也值得一提”引出服务话题。',passage='我们家楼下新开了一家超市。这家超市十分重视商品质量，卖的食物既新鲜又便宜，（　）。为了让顾客更直接地感受商品，超市支持顾客在店内试吃、试用。',page=26)
q(4,'vocabulary','官方词语填空改为完整选项练习：“冰箱里还有我上午做的葡萄汁，给你（　）一杯？”','倒|打扰|退|挂',0,'“倒一杯葡萄汁”是自然搭配。原样题标出正确词“倒”；本练习补写三个干扰项，须视为改编。',page=24)

q(5,'reading','官方综合填空（43题）：再加上占地（　）小，车主也不再为找车位而发愁。','场所|面积|地区|地面',1,'占地面积是固定搭配，表示占用空间的大小；场所、地区、地面均不能在此表示量的大小。',passage='随着智能化程度的加深，电动自行车甚至不再需要使用钥匙，直接用手机开锁就行，再加上占地（　）小，车主也不再为找车位而发愁。',page=32)
q(5,'reading','官方综合填空（44题）：其次是用途（　）。','实用|高档|有利|广泛',3,'后文列出上下班、接送孩子、外出买菜等不同场景，支持“用途广泛”；实用一般修饰工具本身。',passage='其次是用途（　）。电动自行车的使用体验好，适用于多种日常生活场景：上下班、接送孩子、外出买菜……',page=32)
q(5,'reading','官方综合填空（45题）：能（　）多方面需求。','组合|实施|满足|达成',2,'“满足需求”为固定搭配；达成通常与目标、协议搭配，实施与计划、措施搭配。',passage='电动自行车也不用考取驾照，上了年纪的人也可以驾驶，能（　）多方面需求。',page=32)
q(5,'ordering','官方阅读五段排序（51—55题）：按故事发展排列。',[
'因为家里穷，没钱吃饭，他每天晚上煮好一锅粥，等粥凉了结成块，再用刀把粥划成四块。一天两餐，早晨吃两块，晚上再吃两块。即使生活这样艰苦，也没有阻止他求学的决心。',
'范仲淹小时候父亲就去世了，他与母亲相依为命。面对不幸的身世，他从不抱怨，而是选择了勤奋读书。',
'范仲淹向他解释说：“您赠给我好的饭菜，我实在感激，但我平时吃粥习惯了，并没有觉得苦。现在我如果吃了这些东西，就会习惯好饭好菜，那将来就吃不下粥了。”',
'范仲淹收下了饭菜，但是迟迟没有动筷子。过了几天，留守官的儿子再来看范仲淹时，发现自己送给他的饭菜竟然还在那里，都已经坏了。他觉得很奇怪，问道：“难道是饭菜不合口味吗？”',
'范仲淹苦读的事情传开以后，当地一个留守官的儿子见他生活清苦，却依然不放弃学习，十分同情他，便从家里送来好菜好饭。'],[1,0,4,3,2],
'官方答案为B→A→E→D→C。B介绍人物身世，A承接“家里穷”与苦读，E出现送饭者，D叙述饭坏并提问，C回答该问题。',page=33)
official5='为了进一步增进了解，桑国亚开始正式学习茶艺，他走遍了中国各地茶园。这些经历不仅让他收获了与茶相关的知识，还认识了很多热情好客的中国朋友。如今，对茶的热爱让桑国亚开始向更多的人分享中国茶文化。他回国后在学校里教茶文化课。'
q(5,'reading','官方阅读样题节选（64题）：桑国亚是如何学习茶艺的？','向名师请教|参观制茶工厂|浏览茶艺视频|接触各地茶园',3,'节选保留“走遍了中国各地茶园”，与“接触各地茶园”对应；没有说明向名师请教或观看视频。',passage=official5,page=34)
q(5,'reading','官方阅读样题节选（65题）：桑国亚为了分享中国茶文化做了什么？','举办茶文化节|组织茶艺表演|研制茶叶新品种|担任茶文化课程老师',3,'“回国后在学校里教茶文化课”对应担任课程老师；其他推广形式未在所给文本中出现。',passage=official5,page=34)

official6='梅兰芳是著名的京剧表演艺术家，他非常（　），生活中的方方面面都是他观察学习的目标。'
q(6,'reading','官方综合填空（41题）：选择最合适的词。','使劲|好学|优先|发光',1,'“生活中的方方面面都是他观察学习的目标”说明喜爱学习，“非常好学”在句法与语义上均恰当。',passage=official6,page=41)
q(6,'reading','官方综合填空（43题）：梅兰芳从自家院中的牵牛花身上受到了很多（　）。','困扰|欺骗|信赖|启发',3,'后文说明观察花色帮助他搭配舞台服饰，属于得到启发；其他词不符合积极借鉴关系。',passage='关于这些表演服饰颜色的搭配，梅兰芳从自家院中的牵牛花身上受到了很多（　）：哪几种颜色搭配起来鲜艳夺目，哪几种颜色搭配起来素雅大方，哪几种颜色不能搭配，这些都是他在观察五颜六色的牵牛花时感悟到的。',page=41)
q(6,'reading','官方语句填空改为单空练习（51题）：选出恰当的句子。',[
'停着一艘印着“蓝色循环”标志的渔船',
'她便每天都来海边捡塑料瓶',
'守护着数百平方公里的海滩',
'“蓝色循环”正在从浙江走向全国',
'而回收利用后的收益',
'也算是挣点儿钱补贴家用'],1,'“自从加入”要求说明胡松素此后的行为；后句“见证了她的行动”回指每天来捡塑料瓶。',passage='胡松素家住浙江省黄礁岛。自从加入“蓝色循环”海洋塑料废弃物治理项目，（　）。大海每天的潮涨潮落，见证了她的行动。',page=42)
official6ward='无陪护并不是无人陪护，而是由医院安排经过专业培训的护理员进行陪护，实现无家属陪护或陪而不护。为了保证服务质量，护理员上岗前，须经过专业培训，上岗后，他们的工作质量还需要接受患者、医院和公司的多重监管。'
q(6,'reading','官方阅读样题节选（62题）：福建省的无陪护病房护理员：','工作福利好|接受多方监管|必须持证上岗|每年定期考核',1,'节选明确说接受患者、医院和公司的多重监管；经过培训不等同于文中说明“必须持证”。',passage=official6ward,page=43)
q(6,'reading','官方阅读样题改编：对“无陪护”的理解正确的是：','无人照顾患者。|全部依靠家属照顾。|由医院安排专业护理员提供陪护。|不允许医护人员进入病房。',2,'原文直接排除“无人陪护”，并说明医院安排专业培训护理员，因此不能按词面误解。此题干与选项为本站改编。',passage=official6ward,page=43)

def build():
    for row in grammar:
        row['source']['id']='hsk-2026-syllabus'
    # Same-level neighbors provide useful navigation without claiming semantic
    # equivalence. Direct topic references on exercises remain more specific.
    for level in (4,5,6):
        group=[r for r in grammar if r['level']==level]
        for i,row in enumerate(group):
            row['relatedIds']=[r['id'] for r in group[max(0,i-1):i+2] if r['id']!=row['id']]
    (ROOT/'data').mkdir(exist_ok=True)
    for name,rows in [('grammar',grammar),('exams',exams),('questions',questions)]:
        (ROOT/'data'/f'{name}.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print(f'{name}: {len(rows)} records')
    manifest_path=ROOT/'data/sources.json'
    if manifest_path.exists():
        manifest=json.loads(manifest_path.read_text(encoding='utf-8'))
        sources={s['id']:s for s in manifest['sources']}
        sample_path=Path('D:/HSK HSKK/HSK1-6级考试结构与样题.pdf')
        if sample_path.exists():
            sources['hsk-2026-structure-samples']=dict(id='hsk-2026-structure-samples',title=sample_path.name,path=str(sample_path),role='written-exam-structure-and-samples',provenance='user-supplied PDF',pdfPageCount=44,sha256=hashlib.sha256(sample_path.read_bytes()).hexdigest(),redistributionLicense='not specified in supplied PDF')
        for exam in exams:
            oral=exam['oral']['source']
            sources[oral['id']]={**oral,'title':f"HSK{exam['level']} official oral sample",'role':'oral-structure','retrievalMethod':'official sample ZIP; matched by level'}
        manifest['sources']=list(sources.values())
        manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':
    build()
