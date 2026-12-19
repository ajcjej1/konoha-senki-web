import {canCounterGrab, facingToward, manhattan} from './combatRules.js';
import {atCrossroads, canWake, otherPit, palmSide, uppercutReady} from './batchATactics.js';
import {cloneBeside, waterBallAction} from './round3Hotel.js';
import {awakeningStatus} from './tacticalEncounter.js';
import {isLateMission} from './lateMission.js';
import {SKILLS} from '../data/skills.js';

const side=['北','东','南','西'];
const threshold=(unit,fraction)=>Math.floor(unit.maxHp*fraction);
const same=(a,b)=>a.x===b.x && a.y===b.y;
const standing=(battle,id)=>battle.units.find(u=>u.id===id && u.hp>0);
const drill=64;

// A short line for the current objective. Read only the live story state.
// The regular exam script, attack warnings and detailed rules remain available.
export function storyHint(b) {
  const {stage,round,exam,tactical:t}=b;
  const id=stage.id;
  if (id<47 || id>77 || stage.squadMatch || stage.free || stage.practice || stage.online || stage.hotseatPvp ||
      !(isLateMission(stage) || id===drill)) return '';
  const get=key=>standing(b,key);
  const hero=b.units.find(u=>u.side==='player' && u.hp>0 && !u.isClone);
  const boss=get('e_0'),naruto=get('p_1');
  if (!hero) return '';
  if (b.mode==='target') {
    if (id!==55 || !naruto) return '';
    if (b.pendingAction?.tunnel) return '选另一处坑口的空格 · 下回合从侧后出拳';
    if (b.pendingAction?.skillId==='combo' && boss && b.hoveredTarget?.id===boss.id &&
        b.activeUnit?.id===naruto.id && b.prediction?.totalDamage>0 && uppercutReady(b,naruto,boss))
      return '坑边上勾拳 · 命中可决胜';
    return '';
  }
  if (id===drill && naruto) {
    const task=waterBallAction(b,naruto);
    return task ? task.count+'/6 · '+(task.reason || task.name) : '';
  }
  if (!boss) return id===72 && get('e_ukon')?'左近已退场 · 击破右近，护住牙和赤丸':'';
  const spec=stage.tactical;
  const charge=Object.values(t?.charges??{})[0];
  if (charge) {
    const name=SKILLS[charge.skillId]?.name??'忍术';
    return name+'蓄力 · '+(id===77 && naruto?.battleForm?'妖狐之腕可打断':'离开标记直线');
  }
  const last=t?.lastImpact, victim=last && get(last.id);
  if (victim && same(victim,last) && last.round>=round-1 && spec?.onHit && [67,68,74,76].includes(id))
    return (victim.shortName??victim.name)+'还在受击格 · 移开可避追击';
  const goal=()=>threshold(boss,spec.finishAt);
  switch (id) {
    case 47: {
      if (hero.heldByYoroi) return '被抓牢 · 移动挣脱，别原地休息';
      if (boss.grabCells?.length) return boss.grabKind==='sweep'?'横扫将至 · 退出橙格':'直抓将至 · 横移避开蓝格';
      if (canCounterGrab(b,hero,boss,{category:'taijutsu'})) {
        const finish=boss.grabKind==='sweep'?boss.counteredStraight:boss.counteredSweep;
        if (finish) {
          if (!hero.skills.includes('lions_barrage')) return '破绽 · 忍者组合拳可决胜';
          return hero.chakra>=SKILLS.lions_barrage.chakraCost?'破绽 · 狮子连弹命中可决胜':'破绽 · 狮子连弹需 3 查，体术必中';
        }
        return '抓空了 · 本回合体术必中';
      }
      return '赤胴铠会吸查 · 躲开第二击再近身';
    }
    case 48: {
      const palms=t.sealedPalms??[],at=palmSide(hero,boss);
      if (at && !palms.includes(at)) {
        const skill=SKILLS.insect_plug;
        const action=hero.chakra<skill.chakraCost?'先回查克拉':manhattan(hero,boss)>skill.range?'靠近后用虫塞':'用虫塞封掌';
        return '已封 '+palms.length+'/2 · 对准'+at+'掌，'+action;
      }
      return palms.length?'已封'+palms[0]+'掌 · 绕到另一侧再用虫塞':'绕到萨克侧面 · 虫塞封双掌';
    }
    case 49:
      if (exam.deadline) return ''; // The possession countdown takes precedence.
      if (exam.index===3) return boss.hp<boss.maxHp || exam.finalExchangeReady ?
        '最后交锋 · 忍者组合拳命中决胜':'先击伤井野，再用忍者组合拳';
      return exam.index===1?'金色发束会触发心转身 · 留 2 查挣脱':'留 2 查给樱的内心，避开断发';
    case 52: {
      const limit=threshold(hero,spec.counterFinish.heroHp);
      if (hero.hp<=limit && t.lastBossHit>=round-1) return '可回击 · 护心或从侧背贴身出招';
      return '宁次体力压至 '+goal()+' · 换侧打柔拳';
    }
    case 53:
      if (t.shellFaces?.length>=2 || boss.hp<=boss.maxHp*.65)
        return hero.gateTurns?'已破壳 · 莲华命中可决胜':'已破壳 · 先开门，再用表莲华';
      return '破壳 '+(t.shellFaces?.length??0)+'/2 · 绕开砂盾，换面出招';
    case 54: return ''; // The two instructors supply separate live prompts.
    case 55:
      if (!naruto) return '';
      if (boss.rotationTurns) return '回天护身 · 趁机绕到坑口侧后';
      if (manhattan(naruto,boss)===1 && uppercutReady(b,naruto,boss)) return '坑边破绽 · 忍者组合拳命中可决胜';
      if (t.tunnelRound===round-1) return '出洞后趁这回合贴近坑边 · 绕到侧后出拳';
      if (otherPit(b,naruto)) return '已到坑口 · 潜入坑道换侧';
      return naruto.skills.includes('multi_clone') && naruto.skills.includes('combo') && naruto.chakra>=SKILLS.multi_clone.chakraCost ?
        '靠近坑口绕侧 · 贴身也可用鸣人连弹':'影分身引回天 · 本体潜入坑道';
    case 56:
      if (boss.bound?.skill==='shadow_possession') return '已接影 · 维持到下一回合';
      if (otherPit(b,hero)) return '贴近坑口 · 拟影术可从另一端伸出';
      return hero.coatUntil>=round?'外衣生效 · 拟影术射程加两格':'贴近坑口，或用外衣延长影子';
    case 57: {
      const faces=t.shellFaces??[],face=facingToward(boss,hero);
      if (t.phase && face!==boss.facing) return '砂球侧后方 · 直线千鸟可决胜';
      return '已破 '+faces.length+'/3 面 · '+(faces.includes(face)?'换个方向':'从侧面攻击');
    }
    case 58: {
      const rear=get('p_5');
      const hold='鹿丸守岔口 '+Math.min(t.holdRounds??0,2)+'/2 · 第 8 回合起判定';
      if (t.legacyEscorted) return atCrossroads(rear)?hold:'鹿丸回岔口 · 连守两轮，第 8 回合起判定';
      const n=[naruto,get('p_83')].filter(u=>u && u.y<=4).length;
      if (round>=6 && atCrossroads(rear)) return hold;
      return '北侧林缘 '+n+'/2 · '+(n===1?(naruto?.y<=4?'等帕克跟上':'等鸣人跟上'):'鸣人与帕克向北走');
    }
    case 59:
      if (!get('e_1')) return '乌鸦已退场 · 直取勘九郎';
      if (boss.insectSeal || t.puppetDisabledUntil>=round) return '操偶受阻 · 趁机攻击勘九郎';
      return t.threadRevealed?'操偶线已显现 · 踩线或虫塞封本体':'寄坏虫显出操偶线 · 目标是勘九郎';
    case 60:
      return exam.chidoriUses>=2?'再用千鸟要扣 '+Math.ceil(hero.maxHp*.16)+' 体 · 可改用火遁':
        '千鸟还能安全用 '+(2-exam.chidoriUses)+' 次 · 敌体力压至 '+goal();
    case 61:
      if (t.decoyRound>=round-1) return '砂臂已被引开 · 绕背用两千连弹';
      if (t.knotsCut===2) return '砂缚已解 · 小樱向南撤至第 13 行';
      return '剩 '+(2-(t.knotsCut??0))+' 处砂缚 · 贴近小樱斩断';
    case 62:
      if (naruto && canWake(b,naruto,boss)) return '可唤醒 · 鸣人本体近击守鹤';
      if (t.grappleUntil>=round) return '文太已钳制 · 鸣人贴身近击';
      return '破稳 '+Math.min(t.stabilityHits??0,2)+'/2 · 守鹤体力压至 '+threshold(boss,.65);
    case 63: return '护住鸣人到第 8 回合 · 或将一敌打到 35%';
    case 65: {
      if (!naruto) return '';
      if (cloneBeside(b,naruto)) return '分身就位 · 螺旋丸打到 '+threshold(boss,.6)+' 体以下';
      return b.units.some(u=>u.ownerId===naruto.id && u.cloneKind==='shadow' && u.hp>0) ?
        '影分身须与鸣人上下左右相邻':'先在鸣人邻格召影分身，协助塑形';
    }
    case 66: return '击破万蛇 · 或将大蛇丸打到 '+threshold(boss,.35)+' 体';
    case 67:
    case 68:
    case 76:
      if (t.phase && t.readFace!=null) return '敌人看住了'+side[t.readFace]+'侧 · 换侧出招';
      return '敌体力压至 '+goal()+' · 或撑到第 '+spec.arrivalRound+' 回合';
    case 69:
      if (t.breached) return '土壁已破 · 北侧林缘 '+b.units.filter(u=>u.side==='player' && !u.isClone && u.hp>0 && u.y<=6).length+'/2 人';
      if (!t.wallRevealed) return '宁次开白眼 · 或试探两处土壁';
      return '薄壁剩 '+(t.earthWalls?.find(p=>p.weak)?.hp??0)+' 体 · 丁次肉弹破壁';
    case 70: {
      const state=hero.pillStage??0;
      if (state===2) return '辣椒丸需 '+Math.ceil(hero.maxHp*.2)+' 体 · 给蝶弹留 3 查';
      return state===3?'蝶化 · 侧面用蝶弹爆击，留 20 体以上':state===1?'已服绿丸 · 黄丸解锁超倍化':'先服绿色菠菜丸 · 留体力给蝶化';
    }
    case 71: return t.web?'蛛丝已连 · 循丝反击或切断':'借树干挡箭 · 蛛丝可用来反击';
    case 72:
      if (get('e_ukon')) return '双体分离 · 左近和右近均须击破';
      return b.units.some(u=>u.id==='e_ukon')?'右近已退场 · 护住牙和赤丸，击破左近':'护住牙和赤丸 · 左近 65% 时分离';
    case 73:
      if (t.windOpening) return boss.bound?.skill==='shadow_possession'?'已困住笛手 · 维持到下一轮':'防线已开 · 对笛手用拟影术';
      return t.sandArrived?'手鞠斩斩舞 · 命中笛手或击倒怒鬼':'拟影牵制怒鬼 · 保护鹿丸等援军';
    case 74:
      if (!get('p_12')) return '小李第 3 回合或敌体力到 70% 时赶到';
      if (naruto && !t.narutoEscaped) return naruto.y<=11?'交接就绪 · 敌方行动前鸣人脱战':'鸣人到第 11 行以北 · 小李接战';
      return '小李接战 · 敌体力压至 '+goal()+' 或撑到第 8 回合';
    case 75: {
      const lee=get('p_12'),gaara=get('p_14');
      if (!lee || !gaara) return '';
      const covered=gaara.defenseBuff?.source==='shukaku_shield' && manhattan(gaara,lee)<=2;
      if (t.areaWarning) {
        const atRisk=[lee,gaara].filter(u=>t.areaWarning.cells.some(p=>same(p,u)));
        return atRisk.length?'骨林将至 · '+atRisk.map(u=>u===lee?'小李':'我爱罗').join('、')+'移出标记':'两人已避开骨林 · 别踏回标记';
      }
      return covered?'小李在盾内 · 保持两格以内':'小李靠近我爱罗 · 两格内可共用守鹤之盾';
    }
    case 77: {
      if (!naruto) return '';
      const a=awakeningStatus(b,naruto);
      if (naruto.battleForm) return '佐助体力压至 '+goal()+' · 妖狐之腕可断蓄力';
      return a?.ready?'一尾外衣可觉醒 · 打开术与忍具':
        a?'鸣人体力降至 '+threshold(naruto,a.threshold)+' 可觉醒 · 目标 '+goal():'';
    }
    default:return '';
  }
}
