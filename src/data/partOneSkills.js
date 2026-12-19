// Map chapters refer to the numbered village map, not internal stage ids.
export const partOneTimeline = {
  1:[[43,'toad_pact'],[50,'kancho','two_thousand'],[54,'naruto_rasengan'],[66,'valley_one_tail_awaken']],
  2:[[32,'dragon_fire'],[36,'shadow_leaf'],[46,'sasuke_chidori'],[66,'valley_curse_awaken']],
  4:[[29,'mind_transfer','substitute','blink'],[38,'hair_snare']],
  5:[[29,'shadow_possession','substitute','blink'],[62,'shadow_strangle']],
  6:[[29,'expansion_jutsu','human_boulder','eat_snack'],[59,'partial_expansion','spiked_boulder','spinach_pill','curry_pill','chili_pill','super_expansion','butterfly_bomb']],
  7:[[3,'kancho','earth_decapitation','blink','substitute'],[15,'sharingan','water_clone','zabuza_dragon','zabuza_waterfall'],[19,'hound_pact','tracking_fang','chidori']],
  10:[[30,'byakugan','byakugan_strike','substitute','blink'],[41,'heart_guard']],
  11:[[31,'byakugan','byakugan_strike'],[44,'rotation','sixty_four'],[60,'thread_gentle_fist','hundred_twenty_eight']],
  12:[[27,'leaf_whirlwind','leaf_hurricane','shadow_leaf'],[42,'remove_weights','eight_gates','front_lotus','hidden_lotus'],[63,'drunken_fist']],
  13:[[31,'tenten_shuriken','tenten_kunai'],[39,'twin_dragons']],
  14:[[34,'sand_coffin','sand_burial','sand_clone','sand_shield'],[42,'sand_armor'],[46,'sand_spikes','sand_shuriken'],[64,'sand_shower','sand_tsunami','giant_sand_burial','shukaku_shield']],
  15:[[36,'puppet_jutsu','puppet_substitution'],[48,'puppet_needles','puppet_mist'],[61,'black_ant_trap','black_ant']],
  16:[[39,'wind_scythe'],[45,'great_wind_scythe'],[62,'weasel_pact','beheading_dance']],
  17:[[33,'slicing_sound_wave','extreme_sound_wave']],18:[[33,'melody_arm']],19:[[33,'kin_senbon']],
  20:[[15,'hidden_mist','water_clone','water_prison','zabuza_dragon','zabuza_waterfall','zabuza_cleaver']],
  21:[[18,'haku_senbon','haku_water','haku_mirrors']],22:[[34,'earth_fish','mist_clone']],23:[[34,'earth_fish','mist_clone']],24:[[34,'earth_fish','mist_clone']],
  25:[[13,'demon_chain']],26:[[13,'demon_chain']],27:[[14,'iaido']],28:[[14,'iaido']],
  29:[[32,'soft_body','orochimaru_wind','paralysis_bind','curse_seal','snake_hands','five_element_seal'],[55,'snake_pact']],
  56:[[36,'chakra_absorption']],
  70:[[52,'sharingan','crow_genjutsu','tsukuyomi','amaterasu','fireball','exploding_clone','water_fang_bullet']],
  71:[[52,'shark_skin','water_shark']],72:[[46,'temple_sleep'],[54,'chakra_scalpel','mystical_palm','wound_recovery']],
  73:[[54,'nervous_shock','mystical_palm'],[55,'heaven_kick','chakra_rebirth','slug_pact']],
  74:[[58,'earth_dome','earth_boulder','rock_strike'],[59,'earth_slab']],
  75:[[60,'spider_web','spider_gold','spider_armor','spider_pact']],
  76:[[62,'ogre_flute','ogre_pact']],77:[[57,'twin_fists','twin_kicks'],[61,'twin_rashomon']],
  78:[[43,'toad_pact','five_element_release'],[52,'naruto_rasengan','toad_mouth'],[55,'underworld_swamp','toad_oil_flame','needle_jizo']],
  79:[[63,'finger_bullets','willow_dance','camellia_dance','larch_dance']],
};

// These are form-exclusive or bound to a summoned actor. Story encounters set
// the exact transition; free battles offer the form or its activation explicitly.
export const lateFreeSkills={
  14:['sand_manifest'],74:['sound_seal_two'],75:['sound_seal_two'],76:['sound_seal_two'],
  77:['sound_seal_two'],79:['sound_seal_two'],
};
export const soundFinalForms={74:['rising_palm'],75:['spider_bow'],76:['dream_flute'],
  77:['parasitic_demon'],79:['clematis_vine','clematis','bracken']};

function tech(name,desc,range,chakraCost,power,castPose,motionKind,extra={}) {
  const category=extra.category??'ninjutsu';
  return {name,desc,range,chakraCost,power,castPose,motionKind,resolvePose:extra.resolvePose??castPose,
    category,effect:'support',hits:1,accuracy:95,trainable:false,
    tags:[{label:category==='taijutsu'?'体':'忍',cls:'white'},{label:power?'攻':'效',cls:'yellow'}],...extra};
}
const self=(name,desc,cost,pose,kind,extra={})=>tech(name,desc,0,cost,0,pose,kind,{category:'self_buff',...extra});
export const partOneSkills={
  water_fang_bullet:tech('水遁·水牙弹','在目标身边卷起两束旋转水柱，同时击向身体。',3,2,13,'seal','channel',{effect:'projectile',projectileStyle:'water',hits:2}),
  exploding_clone:tech('分身大爆破','在空格留下能爆炸的影分身。受击消失时波及其相邻的敌人。',2,3,0,'seal','clone',{category:'summon_clone',effect:'clone'}),
  five_element_seal:tech('五行封印','扰乱查克拉，两次行动内不能调动忍术。五行解印可解除。',1,3,9,'palm','palmStrike',{chakraDrain:2}),
  five_element_release:tech('五行解印','为自己或相邻同伴解开五行封印，恢复两点查克拉。',1,1,0,'palm','heal',{category:'heal',effect:'heal',restoreChakra:2,healFlat:0}),
  dragon_fire:tech('火遁·龙火之术','沿直线喷出火焰，贯穿同线敌人；已被定住的目标必中。',4,3,29,'seal','mouthShot',{lineOnly:true,pierceLine:true,effect:'fire',projectileStyle:'fire'}),
  hair_snare:tech('断发布阵·查克拉发束','在空格铺下头发。踩中的敌人在下一次行动被定住，井野对其发动心转身必中。',3,2,0,'seal','trap',{fieldSnare:true,delay:3}),
  hundred_twenty_eight:tech('八卦一百二十八掌','连续封击八卦范围内的经络，克制成群的小蜘蛛。',1,4,9,'palm','palmStrike',{hits:6,chakraDrain:4,aoeShape:'cross5',category:'taijutsu',effect:'strike'}),
  remove_weights:self('卸下负重','卸掉绑腿，本场移动加一、敏捷与回避提升。',0,'windup','transform'),
  spinach_pill:self('绿色菠菜丸','三色药丸第一颗，本场仅可服一次，六回合内攻击提升。',0,'snack','heal',{attackUpPct:.25,buffTurns:6}),
  curry_pill:self('黄色咖喱丸','服过菠菜丸后可用，强化身体并开启超倍化。',0,'snack','transform',{attackUpPct:.35,buffTurns:4}),
  chili_pill:self('红色辣椒丸','服过咖喱丸后可用，消耗当前最大体力的两成进入蝶化，并开启蝶弹爆击。',0,'snack','transform',{attackUpPct:.45,buffTurns:4}),
  earth_decapitation:tech('土遁·心中斩首术','潜入地下将对手拖入土中，使其定身。',2,2,8,'seal','ground',{bindTurns:1}),
  puppet_substitution:self('傀儡替身','用傀儡代替本体承受下一次攻击，再选择落脚点。',2,'control','evade'),
  black_ant_trap:tech('黑蚁·收牢','打开黑蚁躯壳困住对手，为乌鸦穿刺创造机会。',2,2,0,'control','puppet',{bindTurns:1}),
  sand_manifest:self('凭依体·守鹤化','自由对战中释放守鹤的力量，开启砂之手和练空弹。',4,'sand','transform'),
  sound_seal_two:self('咒印·状态二','解放咒印，切换为本人的二阶形态，开启专属招式。',3,'seal','transform'),
  great_wind_scythe:tech('风遁·大镰鼬之术','扇起大范围旋风，波及目标周围。',4,3,23,'fan','fan',{effect:'projectile',projectileStyle:'wind',aoeShape:'cross5'}),
  underworld_swamp:tech('土遁·黄泉沼','泥沼吞没中心及相邻四格敌人，使其短暂定身。',4,3,0,'seal','ground',{bindTurns:2,aoeShape:'cross5'}),
  toad_oil_flame:tech('火遁·蛤蟆油炎弹','须自己的文太在场。点燃它吐出的油，火焰覆盖十字五格。',4,4,32,'seal','mouthShot',{effect:'fire',projectileStyle:'fire',aoeShape:'cross5'}),
  needle_jizo:self('忍法·针地藏','发丝裹住身体两回合，近身接触者受到反刺。',2,'seal','guard',{defenseUpPct:.45,buffTurns:2}),
  nervous_shock:tech('乱身冲','扰乱神经信号，两次行动中方向失调、攻防和敏捷降低。',1,3,14,'palm','palmStrike',{statDownPct:.35,statDownTurns:2,effect:'strike'}),
  mystical_palm:tech('掌仙术','将医疗查克拉送入伤处，治疗自身或相邻同伴。',1,2,65,'seal','heal',{category:'heal',effect:'heal'}),
  wound_recovery:self('阴愈伤灭','预先集中医疗查克拉，下次遭受伤害时，按实伤恢复一半。',2,'seal','heal'),
  temple_sleep:tech('涅槃精舍之术','羽毛洒落，范围内敌人陷入睡眠，受伤提前醒来。',4,3,0,'seal','gaze',{bindTurns:2,aoeShape:'cross5'}),
  water_shark:tech('水遁·水鲛弹之术','以水凝成鲨鱼，沿直线追击。',4,3,29,'seal','channel',{effect:'projectile',projectileStyle:'water',lineOnly:true,impactArt:'water'}),
};
