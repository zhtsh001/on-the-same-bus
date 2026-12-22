// An authored, deterministic alternative for rides without a model connection.
globalThis.busOffline = function (c, choices, en) {
  'use strict';
  const say = (zh, english) => en ? english : zh;
  const id = c.playerObservableAction.id, n = c.nextNode, me = c.ownSituation.id;
  const a = me === 'a', b = me === 'b', up = c.ownPosition === 'standing';
  const direct = choices.includes('acknowledge');
  const noticed = c.mustNotice || !(id === 'window' && ((a && n === 1) || (b && n === 2) || (!a && !b && n === 4)));
  const context = a ? say('取件码十一点半就过期了。','My pickup code expires at eleven thirty.')
    : b ? say('右腿还麻着呢。','I still can’t feel my right leg.')
        : say('风又从窗缝里钻进来了。','I can feel the draft again.');
  const incline = {
    sit: a ? 'shift' : b ? 'fold_phone' : 'glance',
    bag: 'glance', feet: 'check_stop', window: a ? 'phone' : b ? 'glance' : 'stay'
  };
  // A route check followed by clutching the bag can look like an imminent exit.
  const expectsExit = c.priorUnderstanding === 'exit' && id === 'bag';
  const sharedPause = c.observedHistory.some(e => e.node === 4 && e.observedAction === say('站在原地，手扶着栏杆','Stood still, holding the rail'));
  let move = incline[id];
  if (c.terminal) move = c.terminal;
  else if (direct) move = a && c.node === 4 && id === 'ask' && c.ownPosition === 'standing' ? 'miss' : 'acknowledge';
  else if (n === 2) move = id === 'glance' || b ? 'brace_rail' : 'brace_seat';
  else if (n === 3) move = b || id === 'feet' || expectsExit ? 'stand_aside' : a ? 'check_stop' : 'make_room';
  else if (n === 4) move = up ? (id === 'stand' || b ? 'hold' : 'sit_back')
    : id === 'stand' ? 'stand_aside' : id === 'feet' ? 'glance' : 'stay';
  else if (n === 5) move = id === 'hold' || id === 'stand' ? 'glance' : a ? 'search' : 'wait_ticket';
  else if (n === 6) move = id === 'ignore' ? 'recover_ticket' : id === 'pin' ? 'search' : b || c.priorDecision?.actionId === 'glance' ? 'search' : 'glance';
  else if (n === 7) move = sharedPause && !up ? 'glance' : !b ? 'move_across' : up ? 'sit_back' : id === 'window' ? 'stay' : 'glance';
  else if (n === 8) move = id === 'space' ? 'glance' : b ? 'check_stop' : 'stay';
  const actionId = choices.includes(move) ? move : choices.includes('check_stop') ? 'check_stop' : choices[0];
  const means = {
    sit: ['private','他只是找了个空位。','They just needed a seat.'],
    bag: n === 3 ? ['exit','包都抱好了，他要下了？','Bag in hand. Is this their stop?'] : ['space','他在给我留地方吧。','Maybe they’re making room for me.'],
    feet: n === 3 ? ['space','他以为我要出去？','Do they think I need to get past?'] : ['exit','他像是随时要走。','They look ready to go.'],
    window: ['private','也许他在认路。','They might be watching for a landmark.'],
    glance: ['contact','他在玻璃里看我？','Are they watching me in the glass?'],
    route: ['exit','他怕坐过站吧。','Maybe they’re afraid of missing their stop.'],
    steady: ['private','他也晃了一下。','That caught them off balance too.'],
    stand: ['exit','他要下了，我别挡着。','They must be getting off. I’ll keep clear.'],
    hold: ['space','等了这么久，原来他在让我？','All this time, were they waiting for me?'],
    sit_back: ['space','他刚才起来，真是为了让我？','Did they get up just to let me through?'],
    stay: ['private','看来这站他也不下。','Looks like this isn’t their stop either.'],
    pin: ['unknown','他鞋尖底下是不是有张纸？','Is that a slip of paper under their shoe?'],
    rescue: ['contact','他捡的会不会是我那张？','Could that be my receipt they picked up?'],
    ignore: ['space','他把脚挪开，好让我捡。','Maybe they moved their foot so I could reach it.'],
    release: ['space','他把纸留给我自己拿。','They left the slip where I could reach it.'],
    space: ['space','他也想一个人坐吧。','They might want a seat to themselves.'],
    leave: ['exit','原来他在这站下。','So this was their stop.'],
    return: ['contact','他把小票递给我了。','They’re handing me my receipt.'],
    point: ['contact','他在给我指那张纸。','They’re showing me where it went.'],
    nod: ['contact','这一下是冲我点的头。','That nod was meant for me.'],
    thanks: ['contact','他特意跟我道了谢。','They stopped to thank me.'],
    ask: c.node === 4 ? ['contact','他怕挡了我的路。','They’re worried they’re blocking me.']
      : c.node === 6 ? ['contact','他想跟我核对站名。','They want me to confirm the stop.']
        : ['contact','他也在想钟楼那一站。','They’ve been thinking about that stop too.']
  };
  if (expectsExit && n === 3) means.bag = ['exit','刚看过路线，又抱紧了包。快到了吧？','First the map, now the bag. Their stop must be close.'];
  const chosen = noticed ? means[id] : [c.priorUnderstanding,'没留意，还是刚才那个猜测。','I missed that. My earlier guess still stands.'];
  const alternatives = [
    ['unknown','也许我想多了。','Maybe I’m reading too much into it.'],
    ['private','他大概有自己的事。','They might have something else on their mind.'],
    ['space','他想让我先动？','Are they waiting for me to move first?'],
    ['exit','他在准备下车？','Could they be getting ready to leave?']
  ];
  if (noticed && id === 'stand') alternatives[2] = ['space','他起来是想让我过去？','Did they stand up to let me through?'];
  if (noticed && n === 6 && !direct) alternatives.unshift(['private','他可能以为是自己的小票。','Maybe they think the receipt is theirs.']);
  const ideas = alternatives.filter(x => x[0] !== chosen[0]).slice(0,2);
  const pick = a ? 0 : b ? 1 : 2;
  ideas.splice(pick,0,chosen);
  const interpretations = ideas.map(([meaning,zh,eng],i) => ({id:'i'+i,meaning,text:say(zh,eng)}));
  const usual = [
    ['stay','他会接着看窗外。','They’ll look out of the window.'],
    ['adjust','他会挪一挪包。','They’ll shift their bag.'],
    ['reach_out','他会朝我点点头。','They’ll give me a nod.']
  ];
  let guesses = usual;
  if (n === 3 || n === 4) guesses = [
    ['stay','他会留在原地等。','They’ll wait right there.'],
    ['adjust',c.playerPosition === 'standing' ? '他会坐回去。' : '他会站起来。',c.playerPosition === 'standing' ? 'They’ll sit back down.' : 'They’ll stand up.'],
    ['leave','他会往车门那边走。','They’ll head for the door.']
  ];
  if (n === 5) guesses = [
    ['stay','他会等那张纸停下。','They’ll wait for the paper to stop sliding.'],
    ['adjust','他会用脚拦住它。','They’ll stop it with a foot.'],
    ['adjust','他会弯腰拾起来。','They’ll bend down and pick it up.']
  ];
  if (n === 6 && !direct && id !== 'ignore') guesses = [usual[0],usual[1],
    ['reach_out',id === 'pin' ? '他会指给我看。' : '他会递给我。',id === 'pin' ? 'They’ll point it out.' : 'They’ll hand it to me.']];
  if (n >= 7 || c.terminal) guesses = [usual[0],['leave','他会走向车门。','They’ll head for the door.'],usual[2]];
  const predictions = guesses.map(([behavior,zh,eng],i) => ({id:'f'+i,behavior,text:say(zh,eng)}));
  const forecast = n === 5 ? (up ? 1 : 2) : n === 8 || id === 'leave' ? 1
    : chosen[0] === 'exit' && (n === 3 || n === 4) || chosen[0] === 'contact' || id === 'pin' ? 2
      : chosen[0] === 'space' ? 1 : 0;
  const why = {
    shift: ['袖子还滴水，别蹭到他的包。','I’d hate to get their bag wet.'],
    fold_phone: ['腿麻了，得把脚伸出去一点。','I need to stretch my leg out a little.'],
    glance: n === 5 ? ['他还站着，也没下车。','They’re still standing. They didn’t get off.'] : n === 6 ? ['我想看清他手里那张纸。','I want a better look at that paper.'] : ['看看我是不是挡着他了。','I’d better see if I’m in their way.'],
    check_stop: a ? ['可别错过东门。','I can’t miss East Gate.'] : ['再看一眼，还有几站。','I’ll check how many stops are left.'],
    stand_aside: b ? ['右脚都麻了，站一会儿。','My foot’s numb. I’ll stand for a bit.'] : ['给他留条路，省得他再挪。','I’ll leave a path so they won’t have to squeeze past.'],
    make_room: ['他要下车的话，膝盖别挡着他。','I’ll tuck my knees in just in case.'],
    hold: id === 'stand' ? ['他都起来了，等他先走。','They’re already up. I’ll let them go first.'] : ['腿还没缓过来，再站一会儿。','My leg still needs a little longer.'],
    sit_back: ['过道空了，坐回去吧。','The aisle’s clear. I’ll sit back down.'],
    move_across: ['换到那边，风就吹不到手了。','Across the aisle I can get away from this draft.'],
    brace_rail: ['抓紧点，别撞上他。','I’d better hold on before I bump into them.'],
    brace_seat: ['手边正好是椅子。','The seat edge is right here.'],
    wait_ticket: ['先别伸手，他的脚就在那儿。','I’ll wait. Their foot is right there.'],
    search: ['口袋空了，会不会在椅子底下？','My pocket’s empty. Could it be under the seat?'],
    recover_ticket: ['趁它还没滑走，赶紧捡起来。','I’ll grab it before it slides away.'],
    miss: ['门一开，我只顾着找站牌，没听清。','The doors opened. I was looking for the stop name and missed the words.'],
    acknowledge: id === 'ask' ? ['他在问我呢，得答一声。','That question was for me. I’ll answer.'] : ['他特意示意了，得让他知道我看见了。','I want them to know I noticed.'],
    npc_exit: ['到东门了，得赶在取件码过期前。','East Gate. I need to get to the locker in time.'],
    player_exit: ['我还要坐到终点。','I’m staying on until the last stop.']
  };
  if (sharedPause && n === 7 && move === 'glance') why.glance = ['钟楼那一站，我们是不是都在等对方？','At Bell Tower, were we both waiting for each other?'];
  const reason = noticed && why[actionId] ? say(...why[actionId]) : context;
  return {noticed,interpretations,interpretationId:'i'+pick,predictions,predictionId:'f'+forecast,actionId,reason};
};
