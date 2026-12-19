import { beastInsectSkills, beastInsectTimeline } from './beastInsectSkills.js';
import { withSkillChoreography } from './skillChoreography.js';
import { partOneSkills,partOneTimeline } from './partOneSkills.js';

// Chapter numbers here are the numbers shown on the village map.
// Form techniques are issued by their encounter, never by a level or a free-battle preset.
function technique(name, range, chakraCost, power, effect, desc, options = {}) {
  const category = options.category ?? 'ninjutsu';
  return {name, category, range, chakraCost, power, effect, desc, hits:1, accuracy:95, trainable:false,
    tags:[{label:category==='taijutsu'?'体':'忍',cls:'white'},{label:power?'攻':'效',cls:'yellow'}], ...options};
}
const shot = (name,style,range,cost,power,desc,options) =>
  technique(name,range,cost,power,'projectile',desc,{projectileStyle:style,...options});
const blow = (name,cost,power,desc,options) => technique(name,1,cost,power,'heavy',desc,{category:'taijutsu',...options});
const guard = (name,cost,desc,options) => technique(name,0,cost,0,'support',desc,{category:'self_buff',...options});
const pact = (name,beast,desc) => technique(name,2,4,0,'support',desc,{category:'summon_beast',beast});

export const campaignSkills = withSkillChoreography({
  ...beastInsectSkills,
  ...partOneSkills,
  valley_one_tail_awaken:guard('九尾查克拉·一尾外衣',0,'体力达到觉醒血线后，在原地披上一尾外衣。本场一次，回复两点查克拉。',{awakening:true}),
  valley_curse_awaken:guard('咒印二阶·觉醒',0,'在原地解放咒印。翼击与黑色千鸟解锁，回复两点查克拉。',{awakening:true}),
  chakra_absorption:blow('查克拉吸收术',0,10,'赤胴铠以掌心夺取查克拉。',{chakraDrain:1}),
  shadow_leaf:blow('影舞叶',0,18,'挑起敌人，降低防御。小李在落地前以表莲华追击可加强伤害。',{hpCost:8,defenseDownPct:.2,debuffTurns:2}),
  insect_double:technique('虫分身之术',2,2,0,'clone','在空格留下虫分身。分身被击破时，虫群反咬攻击者并吸取两点查克拉。',{category:'summon_clone',illusion:true}),
  twin_dragons:shot('双升龙','kunai',3,3,11,'展开两卷忍具，连续三轮投掷。',{hits:3}),
  byakugan:guard('白眼',1,'看清经络与出手方向，两回合内攻击和防御各提高15%。',{attackUpPct:.15,defenseUpPct:.15,buffTurns:2}),
  heart_guard:guard('护住心脉',1,'雏田收掌护住心口，两回合内防御提高四成。',{defenseUpPct:.4,buffTurns:2}),
  rotation:guard('八卦掌回天',3,'旋转释放查克拉，强化防御至下一次行动。',{defenseUpPct:.8,buffTurns:1}),
  sixty_four:blow('八卦六十四掌',3,10,'分四段连续点穴，抽去三点查克拉并封住下一次行动的经络。',{hits:4,chakraDrain:3}),
  thread_gentle_fist:technique('柔拳·循丝反击',5,2,24,'support','顺着鬼童丸留在箭尾的丝线送出柔拳查克拉，使远处的射手失去两点查克拉。',{chakraDrain:2}),
  sand_armor:guard('砂之铠',2,'以砂包覆身体，防御提高三回合。',{defenseUpPct:.35,buffTurns:3}),
  sand_burial:shot('砂瀑送葬','sand',3,2,43,'压紧砂缚柩，只能追击仍被砂缚柩困住的目标。',{requiresBind:'sand_coffin'}),
  sand_spikes:shot('砂球突刺','sand',2,2,20,'从护身砂球伸出砂刺。'),
  sand_arm:shot('砂之手','sand',3,2,22,'守鹤化的砂臂从侧面横扫。'),
  sand_shuriken:shot('砂手里剑','sand',3,2,12,'压实砂粒，连续投出两枚砂刃。',{hits:2}),
  sand_tsunami:shot('流砂瀑流','sand',3,4,18,'流砂席卷目标及相邻四格，使目标陷入砂中。',{aoeShape:'cross5',bindTurns:1}),
  giant_sand_burial:shot('砂瀑大葬','sand',3,4,30,'对被流砂瀑流困住的敌人施压，震击十字五格。',{aoeShape:'cross5',requiresBind:'sand_tsunami'}),
  sand_shower:shot('砂时雨','sand',4,3,12,'从敌人头顶降下砂雨，分两次打击十字五格。',{hits:2,aoeShape:'cross5'}),
  shukaku_shield:guard('最硬绝对防御·守鹤之盾',3,'以压实的砂和地下矿物筑起守鹤形的盾，防御提高至下次行动。',{defenseUpPct:1,buffTurns:1}),
  puppet_needles:shot('傀儡·毒针','senbon',3,2,10,'乌鸦射出毒针，命中后持续中毒。',{poison:true,poisonTurns:2,poisonRate:.04}),
  puppet_mist:shot('傀儡·毒雾','mist',2,3,6,'毒雾覆盖十字五格。',{aoeShape:'cross5',poison:true,poisonTurns:2,poisonRate:.04}),
  black_ant:blow('黑秘技·机机一发',3,32,'对已被黑蚁收牢的目标，由乌鸦的刃从外刺入。',{range:2,requiresBind:'black_ant_trap'}),
  beheading_dance:shot('通灵·斩斩舞','wind',4,4,32,'手鞠用三星扇召镰多利，以风刃扫过十字五格。',{aoeShape:'cross5'}),
  weasel_pact:pact('通灵之术·镰多利',84,'召出手持镰刀的镰多利，由它移动、挥镰和释放斩斩舞。'),
  sickle_slash:blow('镰多利·回旋镰',0,23,'以大镰刀近身斩击。'),
  toad_pact:pact('通灵之术·蛤蟆文太',80,'在空格召来文太。可独立移动，使用蛤蟆短刀和铁炮玉。'),
  slug_pact:pact('通灵之术·蛞蝓',81,'在空格召来蛞蝓。可独立移动、治疗同伴和喷吐酸液。'),
  snake_pact:pact('通灵之术·万蛇',82,'在空格召来万蛇。可独立移动，撕咬或绞住敌人。'),
  hound_pact:pact('通灵之术·帕克',83,'在空格召来帕克，以忍犬的嗅觉追踪目标。'),
  tracking_fang:blow('忍犬·追踪牵制',1,12,'循气味接近敌人，咬住目标使其定身一回合。',{bindTurns:1}),
  shadow_coat:guard('投出外衣',0,'将外衣抛上风口，接下来两轮拟影术的射程增加两格。'),
  toad_leap:blow('蛤蟆跃击',1,22,'跃向三格内的目标，越过沟壑重击。',{range:3}),
  toad_blade:blow('蛤蟆短刀斩',0,24,'文太挥动短刀斩击近身敌人。'),
  water_bullet:shot('水遁·铁炮玉','water',4,2,26,'文太从口中吐出水弹。',{impactArt:'water'}),
  slug_heal:technique('蛞蝓·治疗',3,2,70,'heal','通过蛞蝓向同伴传送治疗查克拉。',{category:'heal'}),
  slug_acid:shot('舌齿黏酸','mist',3,2,24,'喷吐酸液，短时间削弱目标防御。',{defenseDownPct:.2,debuffTurns:2}),
  serpent_fang:blow('万蛇·噬咬',0,24,'万蛇从近身咬住敌人。'),
  serpent_coil:blow('万蛇·缠绞',2,16,'以蛇身缠绕，使目标定身一回合。',{range:2,bindTurns:1}),
  air_bullet:shot('风遁·练空弹','wind',4,3,33,'守鹤吐出压缩风弹。'),
  two_thousand:blow('漩涡鸣人两千连弹',4,10,'影分身从四面围攻。',{hits:5}),
  shadow_strangle:shot('影首缚颈术','shadow',3,2,35,'影子沿已被拟影术定住的敌人攀上颈部。',{requiresBind:'shadow_possession'}),
  spiked_boulder:blow('肉弹针战车',2,30,'以尖刺强化战车，沿直线突进。',{range:3,lineOnly:true}),
  partial_expansion:blow('部分倍化术',2,25,'将手臂局部倍化，打击两格内的对手。',{range:2}),
  super_expansion:guard('超倍化术',3,'巨大化提升攻防两回合。',{attackUpPct:.3,defenseUpPct:.3,buffTurns:2}),
  butterfly_bomb:blow('蝶弹爆击',3,46,'蝶化后将查克拉集中到一拳。',{hpCost:20}),
  tunneling_fang:blow('通牙',2,24,'牙独自沿直线旋转突进。',{range:3,lineOnly:true}),
  wolf_fang:blow('牙狼牙',4,24,'牙与赤丸合为双头狼，沿直线旋转冲击两次。',{range:4,hits:2,lineOnly:true}),
  drunken_fist:blow('醉拳',0,13,'小李以不规则的步法连续攻击。',{hpCost:10,hits:3}),
  crow_genjutsu:shot('乌鸦幻术','crows',3,2,12,'群鸦扰乱对手，使其定身一回合。',{bindTurns:1}),
  tsukuyomi:shot('月读','moon',3,4,22,'万花筒幻术束缚目标。',{bindTurns:2}),
  amaterasu:shot('天照','blackFlame',3,4,32,'以视线聚焦施放黑焰，鼬用它烧开封住走廊的岩宿大蛤蟆食道。'),
  shark_skin:blow('鲛肌·削取查克拉',0,20,'挥动鲛肌削去对手的查克拉。',{chakraDrain:2}),
  toad_mouth:technique('忍法·蛤蟆口束缚术',3,3,10,'support','通灵岩宿大蛤蟆的食道，困住走廊内的目标。',{bindTurns:2,requiresLineOfSight:true}),
  twin_rashomon:guard('通灵术·罗生门',3,'左右近召出巨门防御冲击。',{defenseUpPct:.8,buffTurns:1,effect:'barrier'}),
  chakra_scalpel:blow('查克拉手术刀',2,20,'以查克拉刀切断肌肉，降低攻击与敏捷。',{statDownPct:.2,statDownTurns:2,statDownAffectsDefense:false}),
  chakra_rebirth:guard('忍法·创造再生',4,'解开积蓄的查克拉，恢复自身一半体力。',{selfHeal:true,healRatio:.5,effect:'heal'}),
  heaven_kick:blow('痛天脚',2,33,'纲手用脚跟击碎地面，震及目标周围。',{aoeShape:'cross5'}),
  snake_hands:shot('潜影蛇手','snake',3,2,15,'从袖中放蛇缠敌，定身一回合。',{bindTurns:1}),
  earth_dome:shot('土遁结界·土牢堂无','earth',3,2,12,'土壁吸收被困目标的查克拉。',{chakraDrain:2}),
  earth_boulder:shot('土遁·土陵团子','earth',3,3,32,'掀起巨石砸向目标地点。',{aoeShape:'cross5'}),
  rock_strike:blow('罗汉拳·掌击',1,26,'次郎坊以掌击将对手击倒。'),
  earth_slab:guard('土遁·土陆归来',2,'翻起厚石板迎击肉弹战车。',{defenseUpPct:.5,buffTurns:2,effect:'barrier'}),
  rising_palm:blow('罗汉拳·升击掌',2,31,'咒印二状态下从下方托起并击飞对手。'),
  spider_web:shot('蜘蛛巢开','web',3,2,10,'展开蛛网，缠住目标。',{bindTurns:1}),
  spider_gold:shot('蜘蛛黏金','kunai',4,2,17,'将分泌物凝成坚硬的金色投射物。'),
  spider_armor:guard('粘金之铠',2,'让蜘蛛黏金硬化成甲，抵挡柔拳。',{defenseUpPct:.5,buffTurns:2,effect:'barrier'}),
  spider_pact:pact('通灵之术·雨蜘蛛',85,'召唤母蜘蛛，从卵囊放出成群的小蜘蛛。'),
  spider_rain:shot('雨蜘蛛','web',4,2,14,'卵囊破开，小蜘蛛垂丝落下，以蛛网牵制目标。',{bindTurns:1}),
  spider_bow:shot('蜘蛛战弓·凄裂','arrow',5,4,38,'咒印二状态下射出长距离贯穿箭。',{lineOnly:true}),
  twin_fists:blow('多连拳',2,11,'兄弟两人同时伸拳。',{hits:3}),
  twin_kicks:blow('多连脚',2,12,'以多条腿交错追击。',{hits:3}),
  parasitic_demon:technique('寄生鬼坏之术',1,3,23,'crisis','右近进入对手体内，破坏其身体。',{defenseDownPct:.25,debuffTurns:2}),
  ogre_flute:shot('魔笛·操幻葬曲','sound',3,3,22,'以笛音操纵怒鬼夹击。'),
  ogre_pact:{...pact('通灵之术·三鬼',86,'召出三只怒鬼，以笛声指挥。'),summonCount:3},
  ogre_club:blow('怒鬼·棍击',1,25,'循着笛音贴近目标，以铁棒重击。',{range:2}),
  ogre_spirit:shot('怒鬼·吸取查克拉','spirit',3,2,16,'怒鬼吐出由精神能量形成的物质，接触后吸取查克拉。',{chakraDrain:1}),
  dream_flute:shot('魔笛·梦幻音锁','sound',4,3,12,'笛声引人陷入幻术。',{bindTurns:1}),
  finger_bullets:shot('十指穿弹','bone',4,2,9,'从指尖连续射出指骨。',{hits:3}),
  camellia_dance:blow('椿之舞',2,15,'抽出骨剑高速刺击。',{hits:2}),
  willow_dance:blow('柳之舞',2,13,'以肘、膝等处露出的骨刃连续攻击。',{hits:3}),
  larch_dance:blow('唐松之舞',3,24,'全身生出骨刺，反击周围的敌人。',{aoeShape:'cross5'}),
  clematis:blow('铁线花之舞·花',3,37,'以骨蔓缚住对手后，用密度极高的骨矛突刺。',{range:2,requiresBind:'clematis_vine'}),
  clematis_vine:shot('铁线花之舞·蔓','bone',3,2,17,'抽出脊椎化作骨鞭，使目标定身一回合。',{bindTurns:1}),
  bracken:shot('早蕨之舞','bone',4,4,34,'令骨刺从地面成片升起。',{aoeShape:'cross5'}),
  fox_arm:blow('妖狐之腕',2,24,'一尾外衣伸出查克拉手臂。',{range:3}),
  vermilion_rasengan:technique('朱红螺旋丸',1,3,42,'crisis','鸣人借一尾外衣单手凝聚螺旋丸。'),
  curse_wing:blow('咒印翼击',2,28,'佐助以咒印二的翼横扫。',{range:2}),
  dark_chidori:technique('黑色千鸟',2,3,42,'lightning','以咒印二的查克拉发动千鸟。',{lineOnly:true}),
});

// Available from the indicated battle. Contracts taught in chapter 43 become portable after its result.
export const fighterSkills = {
  ...partOneTimeline,
  ...beastInsectTimeline,
};

export function availableFighterSkills(actorId,chapter) {
  return (fighterSkills[actorId] ?? []).filter(([start])=>start<=chapter).flatMap(([, ...skills])=>skills);
}

export function applyEncounterSkills(battle) {
  const {stage,exam}=battle;
  const setSkills=(id,skills,available=true)=>{
    const unit=battle.units.find(u=>u.actorId===id && !u.isClone);
    if (!unit) return;
    for (const member of battle.units.filter(u=>u===unit || u.ownerId===unit.id && u.cloneKind==='shadow')) {
      member.skills=available ? [...new Set([...member.skills,...skills])] : member.skills.filter(skill=>!skills.includes(skill));
    }
  };
  if (stage.id===60 || stage.id===61) setSkills(14,['sand_arm','sand_shuriken']);
  if (stage.id===62) setSkills(14,['air_bullet','sand_arm'],exam.form!=='human');
  if (stage.id===70) {
    const hero=battle.units.find(u=>u.actorId===6 && !u.isClone);
    if(hero){hero.pillStage=Math.max(hero.pillStage??0,Math.min(3,exam.index));if(hero.pillStage>=3)hero.butterfly=true;}
    setSkills(6,['super_expansion'],exam.index>=1 || hero?.pillStage>=2);
    setSkills(6,['butterfly_bomb'],exam.index>=3 || hero?.butterfly);
  }
  if (stage.id===71 && !stage.tactical) setSkills(11,['thread_gentle_fist'],exam.index===3);
  if (stage.id===74) setSkills(12,['drunken_fist'],exam.index>=3);
  const upgraded={70:[74,'rising_palm'],72:[77,'parasitic_demon'],73:[76,'dream_flute'],75:[79,'clematis','clematis_vine','bracken']}[stage.id];
  if (upgraded) setSkills(upgraded[0],upgraded.slice(1),exam.form==='curse-seal-two');
}
