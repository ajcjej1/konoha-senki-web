// Same footprint as the original forest artwork. The tree trunks at (8,6–7) and
// (2,12–13) block movement and sight; the two low ledges retain their jump terrain.
const forestRows = [
  'fffffffffff','fffffffffff','fffffffffff','ff0000000ff','f000000000f',
  'f000000000f','f0000000f0f','f0000000f0f','f000033333f','f000000000f',
  'f000000000f','f333330000f','f0f0000000f','f0f0000000f','f000000000f',
  'f000000000f','ff0000000ff','fffffffffff','fffffffffff','fffffffffff',
];
export const tacticalForestMap = {mapId:126,width:11,height:20,terrainRows:forestRows.map(row=>Array.from(row,c=>parseInt(c,16)))};

export const hinataDuel = {
  strikePower:{player:66},
  hint:'留在原地正面出拳容易被宁次挡住。换侧贴身封穴，或护住心脉后迎击。',
  roles:{e_0:{archetype:'duelist',stationaryFrontPower:12,skills:['combo','byakugan_strike','byakugan']}},
  phases:[],finishAt:.2,counterFinish:{heroHp:.4,hits:1},
  kit:{skills:['combo','byakugan_strike','byakugan','heart_guard'],gear:['pill','shuriken']},
  finale:{story:[{speaker:'雏田',text:'手指已经使不上力了……可是这一步，我自己来走。'},
    {speaker:'夕日红',text:'宁次，收手！她已经给出她的回答了。'}]},
};

export const puppetDuel = {
  strikePower:{player:88},
  hint:'乌鸦用毒针封路，勘九郎必须跟住操偶距离。把寄坏虫送到乌鸦身上，或趁两者分开直取本体。',
  roles:{
    e_0:{archetype:'puppeteer_pair',puppetId:'e_1',controlRange:4,skills:['combo','puppet_jutsu']},
    e_1:{archetype:'puppeteer_pair',controllerId:'e_0',controlRange:4,stationaryFrontPower:16,skills:['combo','puppet_needles','puppet_mist']},
  },phases:[],finishAt:0,
  kit:{skills:['combo','parasitic_insects','insect_double','long_jump'],gear:['shuriken','pill']},
  // Match the poison from Crow's needles. The two combatants share one toxin.
  skillMods:{puppet_jutsu:{poisonTurns:2,poisonRate:.04,desc:'操纵乌鸦进攻，毒性与傀儡·毒针相同。截断操偶线可以阻止这招。'}},
  effects:{parasitic_insects:{revealThread:true},female_insect_trace:{revealThread:true}},
};

export const spiderDuel = {
  strikePower:{player:116},
  hint:'树干能挡住战弓的直射。蛛丝可以用柔拳或回天切开，也能留作循丝反击的通路。',
  roles:{e_0:{archetype:'skirmisher',phaseHp:.6,lineRange:5,skills:['combo','spider_web','spider_gold','spider_armor','spider_bow']}},
  phases:[{at:.6,form:'curse-seal-two',skills:['spider_armor','spider_bow'],story:[
    {speaker:'鬼童丸',text:'每次你都要转一下肩膀。我找到白眼看不见的地方了。',expression:'咒印二阶'},
    {speaker:'宁次',text:'箭尾还连着一根丝。你能用它改箭路，我也能顺着它找到你。'},
  ]}],finishAt:0,
  kit:{skills:['combo','byakugan_strike','rotation','sixty_four','thread_gentle_fist','long_jump'],gear:['pill','shuriken']},
  skillMods:{thread_gentle_fist:{power:86},sixty_four:{power:41},spider_bow:{power:172}},
  effects:{spider_web:{web:true},spider_bow:{web:true},byakugan_strike:{cutWeb:true},rotation:{cutWeb:true},thread_gentle_fist:{requiresWeb:true}},
};

export const valleyDuel = {
  strikePower:{player:117,enemy:50},
  hint:'鸣人体力降至65%可零消耗觉醒。佐助先觉醒时，鸣人的血线放宽至75%。礁石可挡住直线忍术。',
  awakenings:{
    p_1:{skill:'valley_one_tail_awaken',form:'one-tail',label:'一尾外衣',at:.65,afterOpponent:.75,opponent:'e_0',
      skills:['fox_arm','vermilion_rasengan'],restoreChakra:2,attackBonus:3},
    e_0:{skill:'valley_curse_awaken',form:'curse-two',label:'咒印二阶',at:.65,afterOpponent:1,opponent:'p_1',
      skills:['curse_wing','dark_chidori'],restoreChakra:2,attackBonus:3},
  },
  roles:{e_0:{archetype:'duelist',skills:['combo','sasuke_chidori','fireball','sharingan']}},
  phases:[{requiresForm:'curse-two',skills:['curse_wing','dark_chidori'],roles:{e_0:{skills:['combo','curse_wing','dark_chidori'],phaseHp:1,lineRange:5,chargeCooldown:3}},story:[
    {speaker:'佐助',text:'看清楚了，鸣人。这就是我选的力量！',expression:'咒印二阶'},
    {speaker:'鸣人',text:'水面上有翅膀的影子。看准他要落在哪里！'},
  ]}],finishAt:.15,
  kit:{skills:['combo','shadow_clone','naruto_rasengan','blink','substitute'],gear:['shuriken','pill']},
  skillMods:{
    valley_one_tail_awaken:{restoreChakraFull:true,desc:'觉醒后补满查克拉，解锁妖狐之腕与朱红螺旋丸。本场一次。'},
    sasuke_chidori:{minTargetHpRatio:.18},
    fox_arm:{range:2,power:57,desc:'从两格内伸出查克拉手臂，将对手拉近一格，可打断黑色千鸟。'},
    vermilion_rasengan:{name:'朱红螺旋丸',power:82,chakraCost:3},
    fireball:{name:'火遁·豪火球',lineOnly:true,range:3,power:32,chakraCost:3},dark_chidori:{range:5}},
  effects:{fox_arm:{pull:1,interrupt:true}},
  finale:{clash:true,story:[{speaker:'佐助',text:'连我的护额，你都碰不到。'},
    {speaker:'鸣人',text:'我还没说完呢，佐助！'}]},
};
