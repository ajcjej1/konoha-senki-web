import { monthTraining } from '../core/monthTraining.js';
import { batchA } from './batchA.js';
import { arenaTerrain } from './arenaTerrain.js';
import { STAGE_SOUNDTRACK } from './soundtrackManifest.js';
import { STORY_COMICS } from './storyComics.js';
import { examStoryLocation } from './storyLocations.js';
import { hinataDuel, puppetDuel } from './tacticalEncounters.js';

export const finalsMap = {
  ...arenaTerrain(55, 4, 14),
};

const sealingRoom = './assets/art/panoramas/exam-sealing-room.png';
const nightRoof = './assets/art/panoramas/exam-night-roofs.png';
const barrierRoof = './assets/art/panoramas/exam-roof-barrier.png';
const infirmary = './assets/art/panoramas/exam-infirmary.png';
const memorial = './assets/art/panoramas/exam-memorial.png';
const trainingField = './assets/art/map-14.webp';

export const line = (speaker, text, expression, comic) => ({
  speaker, text, ...(expression && {expression}), ...(comic && {bg:STORY_COMICS[comic]}),
});
const scene = (bg, ...lines) => lines.map(entry => ({...entry, bg}));
const cell = ([x, y]) => ({x, y});
export const step = (action, hint, cells, options = {}) => ({action, hint, cells: cells.map(cell), ...options});
export const attack = (name, shape, skill, power = .26) => ({name, shape, skill, power});
export const fighter = (actorId, x, y, skills, gear = []) => ({actorId, x, y, facing: 0, level: 35, skills, gear});
export const foe = (actorId, x, y, params, skills = ['combo'], gear = []) => ({
  ...fighter(actorId, x, y, skills, gear), params,
});
const charge = attack('牙通牙', 'lane', 'fang_over_fang', .30);

export function match(id, title, mapId, player, enemy, config) {
  const field = config.fieldImage ?? (mapId === 55 ? './assets/art/exam-finals.webp' : ({47: './assets/art/map-47.webp', 14: './assets/art/map-14.webp', 26: './assets/art/map-26.webp', 30: './assets/art/map-30.webp'})[mapId]);
  const {before, after, steps = [], attacks = [], tactical, extraEnemies = [], extraPlayers = [], defeat, fieldImage, region = examStoryLocation(id)?.region ?? 'forest', enterHubAfter = true, ...rules} = config;
  return {
    id, title, chapterTitle: title, region, mapId, mapImage: field, softenLowDamage: true,
    bgm: STAGE_SOUNDTRACK[id].fieldFile,
    arena: mapId === 47 ? 'corridor' : mapId === 55 ? 'forest' : [26,30,126].includes(mapId) ? 'death_forest' : 'forest',
    taskFlow: [], chests: [], fixedSupplies: [], playerUnits: [player,...extraPlayers], playerSpawns: [player,...extraPlayers].map(({x,y})=>({x,y})),
    enemies: enemy ? [{...enemy, facing: 2, slot: 1, fixed: !(tactical || rules.inoDuel || rules.kibaDuel || rules.shadowDuel), matchSoloLevel: true,
      ...(tactical ? {id:'e_0',isTarget:true,aiType:'tactical'} : {aiType:'examOpponent'})}, ...extraEnemies] : [...extraEnemies],
    ...(tactical ? {tactical} : {}),
    exam: {steps, attacks, ...rules},
    briefingLines: [
      {text: rules.brief, highlight: rules.keyword, color: 'blue'},
      ...(!tactical && !rules.inoDuel && !rules.ko && !rules.training ? [{text: '完成场上任务即可推进剧情。打空对手体力可打断一次进攻。', highlight: '打断一次进攻', color: 'blue'}] : []),
      tactical ? {text:tactical.hint,color:'red'} : rules.inoDuel ? {text:'看清地上的金色发束。绕开可继续交手，被困可用「樱的内心」挣脱。',highlight:'金色发束',color:'red'}
        : {text: '到金格后，从「术 · 忍具」使用已学招式。红色斜纹标出下次攻击范围。', highlight: '术 · 忍具', color: 'red'},
    ],
    victoryConditions: ['任务目标　' + rules.goal, (defeat ?? '败北条件　出战忍者倒下') + (rules.protect ? '，或两次让攻击波及小樱' : '')],
    turnBonus: {cutoff: 10, bonusExp: id === 54 ? 0 : 100, tipText: id === 54 ? '完成训练可习得千鸟。' : '10 回合内完成 +100 经验（含第 10 回合）。'},
    scoreRule: {clearExp: id === 54 ? 80 : 160, enemyScores: {}},
    preBattleStory: before, postBattleStory: after,
    nextStageId: rules.finale ? null : ({61:161,62:162}[id] ?? id + 1), enterHubAfter,
  };
}

export const examStages = [
  match(48, '预选第二战 · 志乃对萨克', 47,
    fighter(9,5,10,['combo','parasitic_insects'],['pill']), foe(17,5,5,{hp:655,attack:51,defense:41,chakra:7,move:3},['slicing_sound_wave','extreme_sound_wave']), {
    tactical:batchA[48],ko:true,goal:'从左右侧翼封住双掌，或击倒萨克',brief:'虫分身能引萨克转身，虫塞从侧翼封住对应掌口。',keyword:'侧翼',
    before: [
      ...scene(sealingRoom,
        line('', '中央塔内室。卡卡西收回手，佐助肩头最后一道黑纹终于合拢。他低下头，沉沉睡去。'),
        line('卡卡西', '能替你做的只有这些了。接下来压不压得住，还得靠你自己。'),
        line('大蛇丸', '把写轮眼教给那个孩子的是你啊，卡卡西。难怪他长进这么快。'),
        line('卡卡西', '离我的学生远一点。'),
        line('大蛇丸', '等他觉得自己的力量不够用，你猜，他会来找谁？'),
        line('', '掌中的雷光映亮了石壁。门口已经空了。隔着两道门，卡卡西才听见楼下在报第二场。'),
      ),
      line('月光疾风', '油女志乃，萨克·镫。请下场。'),
      line('萨克', '你就站那么远看着？收拾你，我一只手就够了。'),
      line('志乃', '我在等。你刚才说话的时候，它们已经出发了。'),
    ],
    after: [
      line('', '萨克想撑着地站起来，两只手臂却使不上劲。几只寄坏虫从袖口爬回志乃掌心。', null, 'shino-zaku-arms'),
      line('月光疾风', '萨克无法继续。第二场，油女志乃胜。'),
      line('鸣人', '志乃！刚才从你袖子里爬出来的，平时也全在你身上？', '惊'),
      line('志乃', '当然。你以前没问过。'),
      line('', '第三场，剑美澄绕上勘九郎的肩颈。看台上传来一声脆响，勘九郎的脸竟裂开了。'),
      line('勘九郎', '听见木头响，还不松手？乌鸦，收紧。'),
      line('月光疾风', '剑美澄失去战斗能力，勘九郎胜。下一场，春野樱、山中井野。'),
    ],
  }),
  match(49, '宿敌 · 小樱对井野', 47, fighter(3,5,10,['combo','inner_sakura','heal']), foe(4,5,5,{hp:655,attack:50,defense:42,chakra:6},['mind_transfer'],['feather_dart','feather_dart']), {
    inoDuel:true,goal:'应对断发战术，击伤井野后用忍者组合拳命中她', brief:'井野会追身出拳，也会抢直线投掷羽翅飞镖。你可以移动、使用技能和忍具。',keyword:'羽翅飞镖',outcome:'双方平局',
    before: [
      line('井野', '宽额头，你把护额从头发上解下来干什么？'),
      line('小樱', '以前你送我缎带，我才敢把额头露出来。那时候我上哪儿都跟着你。', '笑'),
      line('小樱', '今天你看看我。我站在你对面了。'),
      line('井野', '……那就都系在额头上。待会儿谁也别找借口。'),
    ],
    after: [
      line('月光疾风', '两人同时倒地。第四场，双方淘汰。'),
      line('井野', '醒了？这么大的额头，挨一拳还是挺响的嘛。'),
      line('小樱', '你下巴上那块青的，也挺显眼。', '笑'),
      line('', '下一场，天天掷出的忍具落了一地。最后一枚苦无擦过扇骨，还是偏了。'),
      line('手鞠', '还能站稳吗？我的扇子可要合上了。'),
      line('月光疾风', '胜者，手鞠。下一组，奈良鹿丸、琴。'),
    ],
    attacks:[],
    steps: [
      step('自由交手','移动、近战或使用忍具',[]),
        step('断发布阵','留意脚下的发束',[],{reveal:[line('井野','你敢把头发剪掉，我就舍不得吗？'),line('','金发落地。井野松开苦无，一只脚却还踩在发梢上。',null,'sakura-ino-hair')]}),
      step('樱的内心','在举手前夺回身体',[],{reveal: [
        line('小樱', '脚抬不起来！刚才剪掉的头发……里面有查克拉？', '惊'),
        line('井野', '我就知道你会冲过来。借你的嘴说一声「认输」，这场就结束了。'),
      ]}),
      step('最后交锋','用忍者组合拳击中已经受伤的井野',[],{reveal: [
        line('小樱', '井野！你肯把缎带借给我，可没说能替我举这只手。给我出去！', '怒'),
        line('井野', '你身体里怎么还有这么大一股劲儿？！'),
      ]}),
    ],
  }),
  match(50, '铃与线 · 鹿丸对琴',47,fighter(5,4,10,['combo','shadow_possession']),foe(19,7,6,{hp:655,attack:52,defense:43,chakra:6},['kin_senbon']),{
    ko:true,goal:'击败琴，或沿千本丝线接影并带琴撞墙',brief:'琴把铃铛系在千本上。接上丝线的影子后，背向南墙退步，琴会同步退向北墙。',keyword:'丝线',shadowDuel:true,
    before: [
      line('琴', '听，两枚千本，只有一声铃。你猜哪枚会先到？'),
      line('鹿丸', '唉，还得猜……我能站远一点吗？'),
      line('琴', '尽管退。墙可不会跟着你往后挪。'),
    ],
    after: [
      line('月光疾风', '琴无法继续。奈良鹿丸胜。'),
      line('丁次', '鹿丸，你上场那会儿一直回头，是在看我吗？'),
      line('鹿丸', '在量我背后那段地。要是跟她站得一样靠墙，躺下的就得多一个了。'),
      line('牙', '赤丸，醒醒，该咱们了。下一个可是鸣人！'),
    ],
    attacks:[attack('千本穿线','lane','kin_senbon'),attack('铃音错位','sweep','kin_senbon')],
    steps: [
      step('辨出无铃的线','站在线的侧面看出第二根千本',[[3,8],[7,9]],{evades:1,mark:'线'}),
      step('引琴投出第二针','换到另一条铃线旁，诱她再次投掷千本',[[4,9],[6,9]],{mark:'线'}),
      step('接上丝线的影子','让脚下的影子顺着千本丝线触到琴',[[5,9],[6,9]],{skill:'shadow_possession',cost:2,linkWire:true, reveal: [
        line('琴', '影子到这里就断了。隔这么远，你还够得到我？'),
        line('鹿丸', '你刚才扔过来的那根线，正好给地上添了一条影子。试试，你的手还抬得起来吗？'),
      ]}),
      step('拟影术 · 后仰撞墙','向南墙边的金格退步，把琴带到北墙前再后仰',[],{hit:true,knockout:true,wallFinish:true}),
    ],
  }),
  match(51, '嗅觉的破绽 · 鸣人对牙',47,fighter(1,5,11,['combo','transformation','multi_clone']),foe(8,5,5,{hp:670,attack:54,defense:44,chakra:8},['four_legs','beast_clone','fang_over_fang']),{
    goal:'拆开牙与赤丸的合击，击败牙',brief:'牙施展四脚之术后，赤丸会用兽人分身变成牙。两人靠近时能使出牙通牙，横移躲开突进，别停在牙身边。',keyword:'横移躲开突进',ko:true,
    before: [
      line('牙', '你也熬到这儿啦？赤丸都记得，你在学校变出来的分身连站都站不住。'),
      line('鸣人', '那你们俩今天睁大眼睛，好好数数！', '气'),
      line('雏田', '鸣人君……牙也加油。'),
    ],
    after: [
      line('月光疾风', '犬冢牙无法继续，漩涡鸣人胜。'),
      line('牙', '赤丸，别舔了……我知道是他赢了。咱俩的牙通牙，居然让那家伙钻了空子。', null, 'kiba-naruto-fang'),
      line('雏田', '鸣人君，手背擦破了。这个药膏，抹一点就好。'),
      line('鸣人', '给我的？谢谢你，雏田！', '笑'),
      line('', '雏田刚把药递过去，电子板上就亮出了自己的名字。另一边写着「日向宁次」。'),
    ],
    kibaDuel:true, attacks:[attack('四脚之术','track','four_legs'),attack('兽人分身','track','beast_clone'),attack('近身追击','track','combo'),charge],props:[['赤丸',7,5]],
    steps: [
      step('影分身诱敌','从侧翼留下诱饵，把两条突进路线拉开',[[3,9],[7,9]],{skill:'shadow_clone',cost:1,mark:'分身',decoy:true,effect:'clone'}),
      step('变身混入','闪过突击，再变成对手的模样',[[4,7],[6,7]],{skill:'transformation',cost:1,evades:1,disguiseAsOpponent:true}),
      step('扰乱嗅觉','近身让牙失去气味线索，赤丸暂时跟丢了目标',[],{besideKiba:true,guard:true, reveal: [
        line('牙', '变成我的样子也没用。哪一个是你，我一闻就——呜！'),
        line('鸣人', '肚子偏偏这时候……咦？牙怎么捂着鼻子蹲下了？', '窘'),
        line('夕日红', '鼻子比平时灵那么多，这一下可够他受的。'),
      ]}),
      step('引开赤丸','绕到牙的另一侧，把赤丸引开',[],{besideKiba:true,changeFlank:true,effect:'smoke'}),
      step('漩涡鸣人连弹','追到牙身边发动分身连击',[],{hit:true,besideKiba:true,skill:'uzumaki_barrage',cost:2,effect:'heavy'}),
    ],
  }),
  match(52, '绝不退缩 · 雏田对宁次',47,fighter(10,5,10,['combo','byakugan_strike']),{
    ...fighter(11,5,6,['combo','byakugan_strike','byakugan']),params:{hp:640,attack:76,defense:46,move:3,chakra:10}},{
    tactical:hinataDuel,ko:true,goal:'将宁次压至两成体力，或在自己四成体力以下受击后，从侧背或在护心状态下贴身回击',brief:'宁次守住内圈。从侧面回击，或等他逼近时护住心脉，再找迎击的机会。',keyword:'迎击',outcome:'宁次晋级',
    before: [
      line('宁次', '雏田大人，你每次想让别人相信你，都先低下头。'),
      line('雏田', '我……我知道。'),
      line('宁次', '认输吧。等我点了穴，你连抬手都会很难。'),
      line('鸣人', '雏田！你自己想怎么做，就怎么做！', '气'),
      line('雏田', '……我想打。宁次哥哥，请指教。'),
    ],
    after: [
      line('宁次', '为什么还站起来？你的手已经抬不动了。'),
      line('雏田', '宁次哥哥……连站在这里的时候，你也一直在为宗家和分家的事痛苦吧。'),
      line('', '宁次抢上一步。几名上忍同时跃下看台，把他的手截在半空。'),
      line('月光疾风', '到此为止。日向宁次胜。医疗班，快！'),
      line('鸣人', '雏田，你听见没？刚才谁也没能让你认输。'),
      line('', '担架出了门。鸣人攥起沾了雏田鲜血的手，转身看向宁次。', null, 'blood-oath'),
      line('鸣人', '这笔账，我记住了。', '气'),
    ],
  }),
  match(53, '卸下负重 · 小李对我爱罗',47,fighter(12,5,10,['combo','leaf_whirlwind','front_lotus','eight_gates','hidden_lotus']),foe(14,5,5,{hp:680,attack:56,defense:47,chakra:8,move:2},['sand_shield','sand_coffin']),{
    tactical:batchA[53],ko:true,goal:'破壳后莲华命中、敌方体力≤30%或击倒，或活到第8回合',brief:'卸重后移动力增加。砂盾护住正面，影舞叶可以削弱防御。',keyword:'另一侧',outcome:'我爱罗晋级',
    before: [
      line('小李', '凯老师，连从背后踢过去，砂也会自己挡住。'),
      line('凯', '李，把脚上的负重取下来吧。'),
      line('小李', '真的？您平常只准我在保护重要的人时取下来！'),
      line('凯', '今天我准了。让大家看看你每天是怎么练的。'),
    ],
    after: [
      line('', '砂缠紧了小李的左臂和左腿。凯落在两人之间，替他挡下了又一股砂。'),
      line('我爱罗', '你为什么要救他？'),
      line('凯', '因为他是我的学生。'),
      line('', '凯回过头。小李已经失去了意识，右手却还举着，摆的仍是每天练习的起手式。凯上前抱住了他。', null, 'lee-standing'),
      line('凯', '李……够了。老师在这里。'),
      line('月光疾风', '我爱罗晋级。最后一场，秋道丁次对多斯。'),
      line('丁次', '把耳朵护住了！这回看我的肉弹战车！'),
      line('多斯', '耳朵堵住也听得到。声音会顺着你碰到我的地方传进去。'),
      line('', '丁次倒下。多斯晋级。余下的考生依次抽签，号码被填进正式赛的对阵表。'),
      line('鸣人', '第一场……我对宁次。雏田，你等着看吧。'),
      line('三代火影', '离正式赛还有一个月。各位已经知道对手是谁了，好好用这段时间。'),
    ],
  }),
  match(54, '一个月的约定 · 通灵与千鸟',14,fighter(1,5,12,['combo','shadow_clone','toad_pact','water_walk']),foe(78,8,9,{hp:680,attack:53,defense:48,move:3,chakra:6},['combo']),{
    tactical:monthTraining,goal:'鸣人与文太完成通灵对练，再由佐助以写轮眼千鸟命中或击败卡卡西',brief:'训练分两场。先在水边调动查克拉，再由佐助从岩壁一侧完成千鸟。',keyword:'两场',training:true,
    before: [
      line('鸣人', '卡卡西老师要训练佐助，就把我交给你了？我可只有一个月啊！', '愁'),
      line('惠比寿', '那就先别急着跑。你脚底一使劲，水面就破了。再试一次。'),
      line('惠比寿', '请等一下。那边那位白头发的先生！请您离女浴池远一点！'),
      line('', '惠比寿刚冲过去，就被一只大蛤蟆拍倒在地。鸣人看看昏过去的老师，又看看蛤蟆背上的白发男人。'),
      line('鸣人', '喂！你把我的老师打晕了，我的修行怎么办？那就你来教！', '气'),
      line('自来也', '小鬼，嗓门倒挺大。你先往水上走两步。嗯？把衣服撩起来，让我看看肚子上的印。'),
      line('自来也', '怪不得劲儿老往一边歪。谁又在上面加了一道五行封印……站好，可能有点疼。'),
      line('鸣人', '咦？脚底下稳了！那你刚才干吗让我摔这么多次！', '惊'),
      line('自来也', '有力气嚷嚷就伸手。想学通灵，先在蛤蟆契约上签下自己的名字。'),
    ],
    after: [
      line('卡卡西', '听见这声音了吗？查克拉集中在手上，像一千只鸟一起叫，所以叫千鸟。'),
      line('佐助', '速度上来以后，两边的东西都看不清了。原来要用写轮眼，是为了看清对方的反击。'),
      line('卡卡西', '还有一件事要记住。以你现在的查克拉，一天用两次就是极限。'),
      ...scene(nightRoof,
        line('', '这一个月里，有一晚，多斯在屋顶找到了独坐的我爱罗。'),
        line('多斯', '先除掉你，我就能早点轮到佐助了……等一下，那是什么？'),
        line('', '砂涌过屋脊。多斯再也没有回到赛场。稍远处，兜正同砂隐的马基核对袭击木叶的安排。'),
        line('月光疾风', '砂隐和音忍……得把这件事报告给火影大人。'),
        line('马基', '木叶的考官，留步。刚才的话，你听去了多少？'),
        line('', '疾风的刀被卡住了。马基抬起另一只手。天亮时，同伴在屋顶找到了疾风，他没能把情报带回去。'),
      ),
      ...scene(trainingField,
        line('', '正式赛当天，鸣人绕道经过训练场。雏田站在他们练习过的木桩旁。'),
        line('鸣人', '偷偷跟你说，想到要跟宁次打，我也有点心虚。平时那些大话，你听了是不是也想笑？', '愁'),
        line('雏田', '我记得你在这儿摔倒过好多次。可第二天过来，你又站在这里。鸣人君，我一直觉得……这样很了不起。'),
        line('鸣人', '嘿嘿。跟你说完，我好像真的敢去了！', '笑'),
      ),
    ],
  }),
  match(55, '天才与吊车尾 · 鸣人对宁次',55,fighter(1,5,12,['combo','shadow_clone']),foe(11,6,6,{hp:700,attack:58,defense:48,chakra:8,move:3},['byakugan_strike']),{
    tactical:batchA[55],ko:true,goal:'从坑边绕后上勾拳，或击倒宁次',brief:'用分身从另一侧迫使宁次开回天，或绕开石柱接近侧面。',keyword:'回天',
    before: [
      line('不知火玄间', '我是这次正式赛的考官，不知火玄间。第一场，漩涡鸣人对日向宁次。'),
      line('宁次', '那天你替雏田大人攥紧拳头，我记得。可你知道我额头这块布下面是什么吗？'),
      line('宁次', '这是分家孩子从小就得戴着的咒印。我父亲跟日足大人生得一模一样，只因出生晚了一步，死的便是他。'),
      line('鸣人', '你家的事，我不敢说我都懂。可雏田那天站了几次，你也亲眼看见了吧？'),
      line('宁次', '那就让我看看。等穴道被封住，你还打算怎么站起来。'),
    ],
    after: [
      line('', '倒在地上的鸣人化成了烟。宁次还没低头，脚下的土就拱开了。鸣人从坑里跃起，一拳击中他的下巴。', null, 'naruto-uppercut'),
      line('鸣人', '分身术啊……我以前最怕考的，就是这一项。', '笑'),
      line('不知火玄间', '日向宁次无法继续。胜者，漩涡鸣人。'),
      ...scene(infirmary,
        line('', '医务室里，日向日足在宁次床边跪下，将一封信放在他手边。'),
        line('日向日足', '云隐要的是我的尸身。我本打算自己去。是你父亲把我打倒，替我赴了死。'),
        line('日向日足', '他要救自己的哥哥。这是他亲口告诉我的话。这封信，他让我留给你。'),
        line('宁次', '……父亲，是您自己选的吗？'),
      ),
      line('', '场上，佐助迟迟未到，他的比赛被顺延。志乃刚走下看台，勘九郎便举起了手。'),
      line('勘九郎', '我弃权。'),
      line('志乃', '连背上的包都没解开。你想把傀儡留给谁看呢？'),
    ],
  }),
  match(56, '借洞接影 · 鹿丸对手鞠',55,fighter(5,4,12,['combo','shadow_possession']),foe(16,8,5,{hp:715,attack:56,defense:47,chakra:7,move:3},['wind_scythe']),{
    tactical:batchA[56],ko:true,goal:'拟影术控制手鞠到下一行动，或将其打至30%／击倒',brief:'利用坑影和外衣延长拟影术射程。手鞠会保持距离寻找风压路线。',keyword:'地下的影子',outcome:'手鞠晋级',
    before: [
      line('手鞠', '他们都盼着看宇智波。我们两个上来，看台倒安静了。'),
      line('鹿丸', '正好。安静点，我还能算算太阳挪了多少。'),
      line('手鞠', '是在算你那条影子吧？我已经量过它最远够到哪儿了。'),
    ],
    after: [
      line('手鞠', '那条影子竟然从脚后的坑里钻了出来……你都捉住我了，怎么还喊认输？', null, 'shikamaru-temari-hole'),
      line('鹿丸', '刚才想了好几步，现在的查克拉只够维持这一步了。再往后，我拿什么打？'),
      line('不知火玄间', '奈良鹿丸认输，手鞠胜。'),
      line('阿斯玛', '看台上的人都在叹气。那小子，倒是连自己还能撑多久也算进去了。'),
      line('', '场边卷起一阵树叶。小樱踮起脚，终于在人群缝隙里看见了熟悉的团扇族徽。'),
    ],
  }),
  match(57, '千鸟破砂 · 佐助对我爱罗',55,fighter(2,6,12,['combo','sharingan','sasuke_chidori']),foe(14,6,6,{hp:750,attack:60,defense:49,chakra:8,move:2},['sand_shield','sand_coffin']),{
    tactical:batchA[57],ko:true,goal:'侧击诱出砂球后以千鸟见血、击穿三面砂壳，或击倒',brief:'用体术迫使砂盾转向，沿无遮挡的直线使用千鸟。',keyword:'砂盾换面',outcome:'比赛中断',
    before: [
      line('小樱', '佐助！卡卡西老师！你们总算到了！', '笑'),
      line('佐助', '鸣人，你那场怎么样？', '笑'),
      line('鸣人', '赢了！你可别让我白等这么久啊。', '笑'),
      line('不知火玄间', '宇智波佐助，砂瀑我爱罗。两人就位，比赛开始。'),
      line('我爱罗', '母亲……再等一下。让我看看他的血。'),
    ],
    after: [
      line('我爱罗', '热的……这是谁的血？我的？', null, 'chidori-sand'),
      line('', '佐助抽回手。看台上落下白羽，前排的观众一个接一个垂下了头。'),
      line('小樱', '大家怎么同时睡着了……羽毛也没有落在衣服上。是幻术！解！'),
      line('手鞠', '勘九郎，扶住他！我爱罗这样完不成作战，先撤！'),
      line('不知火玄间', '佐助，比赛到此为止。盯住我爱罗，别让他走远！'),
      ...scene(barrierRoof,
        line('', '主看台上，假扮风影的大蛇丸挟住三代火影。四名音忍在屋顶四角撑起了紫色结界。'),
        line('三代火影', '竟然坐到我身边来了……大蛇丸。'),
        line('大蛇丸', '这么多年没见，老师。我们就在这里好好叙叙旧吧。'),
      ),
    ],
  }),
  match(58, '追踪与断后 · 帕克的气味',30,fighter(3,5,15,['combo','dispel','heal']),foe(33,6,5,{hp:700,attack:55,defense:46,chakra:6,move:3},['combo']),{
    tactical:batchA[58],ko:true,goal:'鸣人与帕克抵达北侧林缘，或鹿丸连守岔口两轮（第8回合起判定）',brief:'小樱和鸣人护送帕克向北，鹿丸能以拟影术牵制一路追兵。',keyword:'断后',outcome:'追踪继续',
    defeat:'败北条件　小樱、鸣人、鹿丸或帕克倒下',
    extraPlayers:[fighter(1,7,14,['combo','shadow_clone']),fighter(5,4,14,['combo','shadow_possession']),
      {...fighter(83,6,12,['tracking_fang','combo']),params:{hp:340,defense:42,move:4,chakra:6}}],
    extraEnemies:[{...foe(33,4,10,{hp:300,attack:48,defense:36},['combo']),id:'e_1',aiType:'tactical',slot:2},
      {...foe(34,9,10,{hp:280,attack:47,defense:34},['combo','kin_senbon']),id:'e_2',aiType:'tactical',slot:3}],
    before: [
      line('卡卡西', '小樱，你已经解开了？好。叫醒鸣人和鹿丸，跟上佐助。'),
      line('小樱', '鸣人，醒醒！还有你，鹿丸，眼睛都睁开了，就别装睡啦！', '怒'),
      line('鹿丸', '唉……连这都被你看见了。'),
      line('帕克', '我是帕克。有什么话边走边说。那孩子的气味已经过了外墙。'),
    ],
    after: [
      line('阿斯玛', '绷住了这么多人？行了，鹿丸，你可以把手放下了。'),
      line('鹿丸', '您再晚一点，我就真得跟他们商量商量了。'),
      ...scene(barrierRoof,
        line('', '屋顶上，两口棺木顶开瓦面。棺盖后传来两声闷响，紫焰遮住了阵中的人影。'),
        line('三代火影', '连两位老师也要任你摆布吗？'),
        line('大蛇丸', '您教过我的术，我一直记得。今天也请您见识一下我的。'),
      ),
      line('帕克', '前面有两股气味分开了。跟紧我，别跟丢了佐助那一股。'),
    ],
  }),
  match(59, '看不见的丝线 · 志乃对勘九郎',126,fighter(9,3,14,['combo','parasitic_insects']),{
    ...fighter(15,7,9,['combo','long_jump']),params:{hp:680,attack:66,defense:48,move:2,chakra:6}},{
    fieldImage:'./assets/art/map-26.webp',tactical:puppetDuel,ko:true,
    extraEnemies:[{...fighter(35,5,12,['combo','puppet_needles','puppet_mist','long_jump']),name:'乌鸦',shortName:'乌鸦',id:'e_1',slot:2,
      facing:2,matchSoloLevel:true,aiType:'tactical',params:{hp:390,attack:63,defense:45,move:3,chakra:9}}],
    goal:'击倒操纵乌鸦的勘九郎',brief:'乌鸦挡在林道中间。本体藏在后方；寄坏虫能沿查克拉线找到操纵者。',keyword:'查克拉线',
    before: [
      line('勘九郎', '宇智波，追到这里就够了。我的傀儡还一直收着呢。'),
      line('志乃', '正好。正式赛上你弃权，我还没见过它怎么动。'),
      line('佐助', '志乃？你怎么跟过来的？'),
      line('志乃', '我在你身上放过一只虫。你去追我爱罗。这里，本来就轮到我。'),
    ],
    after: [
      line('勘九郎', '乌鸦的手指怎么不动了……你什么时候找到我的？'),
      line('志乃', '你每扯一下线，都要送出查克拉。对我的虫来说，那就是路。', null, 'shino-kankuro-bugs'),
      line('', '最后几根傀儡线断了。志乃想扶树站起来，手却从树皮上滑了下去。'),
      line('油女志微', '志乃，别再催虫了。放松，我让它们把毒带出来。'),
    ],
  }),
  match(60, '咒印的极限 · 佐助追击',30,fighter(2,5,13,['combo','sharingan','sasuke_chidori']),foe(14,5,6,{hp:790,attack:61,defense:51,chakra:8,move:3},['sand_coffin']),{
    tactical:batchA[60],ko:true,goal:'我爱罗体力≤45%／击倒，或佐助坚持到第8回合',brief:'从侧翼追上砂臂。第三次千鸟开始需额外支付最大体力的16%。',keyword:'第三次',outcome:'同伴赶到',
    before: [
      line('手鞠', '我爱罗，你的手还在流血。再往前就到——'),
      line('我爱罗', '走开。他追来了。'),
      line('佐助', '那只手……刚才千鸟击穿的地方，已经全变成砂了。'),
      line('我爱罗', '刚才看见自己的血，我一直在想你。再用一次，你那只手。'),
    ],
    after: [
      line('佐助', '手指……松不开。可恶，偏偏是现在！', '痛'),
      line('鸣人', '佐助！看这边，我来接你！', '气'),
      line('', '鸣人接住从树上跌落的佐助。小樱抢到他们前面。伸向佐助的砂臂一偏，将她按在树干上。'),
      line('我爱罗', '她明明怕得发抖。为什么还挡在前面？'),
      line('佐助', '鸣人，带小樱走。我的身体还能替你们挡一下。'),
    ],
  }),
  match(61, '不能丢下同伴 · 鸣人与砂之怪物',30,fighter(1,6,13,['combo','shadow_clone','multi_clone']),foe(14,6,5,{hp:820,attack:64,defense:53,chakra:8,move:3},['sand_coffin']),{
    tactical:batchA[61],ko:true,goal:'在小樱存活时以分身诱臂接两千连弹，或将敌人压至40%／击倒，亦可切开砂缚后护送小樱南撤',brief:'砂臂直指小樱，影分身能截住射线，鸣人趁机绕到侧后。',keyword:'小樱',
    defeat:'败北条件　鸣人或小樱倒下',
    extraPlayers:[{...fighter(3,5,10,['combo','heal']),fixed:true,params:{hp:350,defense:42}},
      {...fighter(2,4,12,['combo']),params:{hp:230,chakra:1}}],
    before: [
      line('鸣人', '佐助，以前在桥上你也说身体自己动了。这回轮到我，你就不能在后面等一会儿吗？'),
      line('', '砂一点一点收紧。小樱握着苦无的手垂下来，鸣人看见自己的膝盖也在抖。'),
      line('鸣人', '喂，我爱罗！你的对手在这儿！松开她！', '气'),
      line('我爱罗', '就为了他们两个，你还敢回来？'),
    ],
    after: [
      line('我爱罗', '怎么会……刚才明明是个连脚都站不稳的家伙！'),
      line('鸣人', '小樱！听得见吗？我和佐助都在这儿！'),
      line('', '砂从林地翻上树梢，聚成了守鹤的整个身躯。鸣人抓紧树枝，想起那个签了自己名字的卷轴。'),
    ],
  }),
  match(62, '唤醒我爱罗 · 文太对守鹤',30,fighter(1,6,14,['combo','shadow_clone','transformation']),foe(14,6,5,{hp:920,attack:68,defense:54,chakra:9,move:2},['sand_coffin']),{
    tactical:batchA[62],ko:true,goal:'文太破稳、鸣人唤醒，或直接击倒守鹤',brief:'文太独立行动。侧斩、铁炮玉能使守鹤失稳，再由鸣人接近头部。',keyword:'组合变身',
    defeat:'败北条件　鸣人倒下',
    extraPlayers:[{...fighter(80,5,13,['toad_blade','water_bullet','toad_leap','long_jump']),params:{hp:620,attack:58,defense:49,move:4,chakra:7}}],
    before: [
      line('鸣人', '蛤蟆吉，别探头！刚才那条砂尾又扫过来了。', '惊'),
      line('蛤蟆吉', '喂！小子，你叫得出我老爸吗？照它这个拆法，林子里可没几棵树够躲的。'),
      line('鸣人', '上次可是在悬崖底下才见到他的……好！这回要借多少查克拉，我心里有数了。', '气'),
        line('', '烟散了。鸣人脚下的树梢变成了文太的脑袋。对面，守鹤鼓起肚皮，文太已经拔出了短刀。', null, 'shukaku-gamabunta'),
    ],
    after: [
      line('', '砂扣住了鸣人的手。他借着最后一点力气迎头撞去。我爱罗的眼皮动了，那双失焦的眼睛终于看见了他。', null, 'naruto-gaara-headbutt'),
      line('', '守鹤的身躯塌了。两个少年摔回林地。鸣人抬不起腿，伸出手肘，一点一点往前挪。'),
      line('我爱罗', '别过来……你怎么还有力气？'),
      line('鸣人', '一个人走回家，门里面一点声音都没有。那种日子我也过过。是他们先来找我说话的。'),
      line('鸣人', '你要把他们带走，我就是爬，也得爬到你面前。'),
      line('佐助', '鸣人，够了。小樱身上的砂已经散了。'),
      line('手鞠', '我爱罗，把胳膊搭过来。勘九郎，扶住另一边。'),
      line('我爱罗', '……手鞠，勘九郎。对不起。'),
      line('勘九郎', '……嗯。我们回去吧。'),
      ...scene(memorial,
        line('', '几天后，村里下着雨。人们一个接一个，在三代火影的遗像前放下一朵白花。'),
        line('木叶丸', '爷爷，今天大家都来看你了。'),
        line('鸣人', '木叶丸，我陪你。等雨停了，咱们一起回去。'),
      ),
    ],
  }),

];

export const examStageById = Object.fromEntries(examStages.map(stage => [stage.id, stage]));
