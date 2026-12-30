// The form is the friend. Lineage, cosmetics and play XP still belong to the player.
export const snacks=['Berry jelly','Twin cherries','Salmon sushi','Bone biscuit','Matcha mochi','Ice pop','Tangerine','Cookie stash','Power shake','Banana'];
export const tricks=['Jelly juggle','Cherry blitz','Royal paw','Biscuit spin','Moon hop','Glacier slide','Zen orbit','Cookie heist','Double press','Banana blitz'];
// The wallet-bound AXO inherits the six original Hatchery temperaments.
// Its arcade friends retain their own individual voices.
export const temperaments=[
 ['Calm & observant','I can hear the falls from here. Listen.','I noticed you coming from three bridges away.'],
 ['Cheerful & bold','Sun’s up. Let’s beat it to the top!','Together? We could outrun a sunbeam!'],
 ['Brave & curious','I found a secret trail. Shall we go first?','You can hold my paw. I’m going in!'],
 ['Dreamy & intuitive','I dreamed we’d meet beneath this tree.','My whiskers say you brought a surprise.'],
 ['Playful & loyal','Pick a game! I’m always on your team.','Tag! You’re it forever.'],
 ['Shy & clever','I saved us a quiet spot by the stars.','Psst. I solved our secret code.']
];
export function companionVoice(species,vitals,form=0){
 const [trait,welcome,touch]=temperaments[species];
 const requests={happiness:'Play catch with a snack?',energy:'Low energy… Can we light the lanterns and rest?',curiosity:'How about some combo practice?',bond:'A cuddle would feel good. Let’s pop some bubbles!'};
 const need=Object.keys(requests).filter(k=>Number.isFinite(vitals?.[k])&&vitals[k]<35).sort((a,b)=>vitals[a]-vitals[b])[0];
 const voice=form===0?{...friends[0],trait,hello:welcome,touch}:friends[form];
 return {...voice,hello:requests[need]||voice.hello,need};
}
export const moves=['pulse','guard','burst'];
export const friends=[
 {trait:'Curious detective',stunt:'Count the jellies! Wait… who ate one?',hello:'I found a footprint! Oh. It’s mine.',hint:'Does anything in here wobble?',yum:'Aha! Jelly. My case is closed.',taste:'Interesting. I’ll need another sample.',clean:'I can see the reef in every bubble!',sleep:'One last mystery… where do dreams go?',combo:'Ripple test',order:'0120',win:'Theory confirmed. We make a great team!',touch:'Wait! Let me investigate that finger.',close:'You’re my favorite unsolved mystery.'},
 {trait:'Impatient speedster',stunt:'Blink and you’ll miss the cherries!',hello:'Race you to the kitchen. GO!',hint:'Something red. Two bites. One stem.',yum:'Double cherry boost! Time me!',taste:'Can I eat this on the run?',clean:'Fastest bath in the whole reef!',sleep:'Wake me up at the starting line.',combo:'Speed trap',order:'0012',win:'Personal best! Again, again!',touch:'Too slow! Okay, you got me.',close:'I’d slow down for you. A little.'},
 {trait:'Picky aristocrat',stunt:'You may applaud now.',hello:'Ah, my staff has arrived.',hint:'Raw fish. A bed of rice. Obviously.',yum:'Sushi. At last, someone with taste.',taste:'I shall leave an anonymous review.',clean:'I will deny enjoying that.',sleep:'An audience with me resumes at dusk.',combo:'Velvet ambush',order:'1020',win:'Grace. Precision. Now we nap.',touch:'You may scratch behind one ear.',close:'I saved you a spot in my sunbeam.'},
 {trait:'Loyal hype pup',stunt:'Catch! Spin! Again!',hello:'You’re here! I told EVERYONE!',hint:'Please tell me there’s a crunchy bone.',yum:'BISCUIT! Half for you! …Oops.',taste:'More please! For research!',clean:'Shake time! Sorry about the walls.',sleep:'Guarding you. With my eyes closed.',combo:'Zoomie loop',order:'0202',win:'WE DID IT! High paw!',touch:'You found my tail button!',close:'I’d fetch the moon for you.'},
 {trait:'Pond oracle',stunt:'The moon and I have an arrangement.',hello:'The lily pads foretold your return.',hint:'A round, green, chewy little moon…',yum:'The mochi prophecy is fulfilled.',taste:'The pond has… mixed feelings.',clean:'Rain at last! The pond rejoices.',sleep:'The lotus closes. I follow.',combo:'Lotus leap',order:'1201',win:'Precisely as the pond predicted.',touch:'A ripple! An omen! Another, please.',close:'In every future I see us together.'},
 {trait:'Meticulous analyst',stunt:'I calculated the perfect slide.',hello:'Today’s forecast? Excellent slide conditions.',hint:'The colder the fish, the better.',yum:'Optimal fish-to-ice ratio. Ten out of ten.',taste:'Logged under “room temperature”.',clean:'Feathers aligned. Drag reduced.',sleep:'Entering low-power mode.',combo:'Cold snap',order:'1102',win:'Every move accounted for.',touch:'Contact confirmed. One hug pending.',close:'I counted twice. You’re my number one.'},
 {trait:'Unbothered sage',stunt:'Round and round. Breathe.',hello:'Stay a while. The water’s perfect.',hint:'Something citrusy for my head?',yum:'A tangerine. Balance restored.',taste:'Let’s enjoy this slowly.',clean:'Tiny bubbles. Big peace.',sleep:'Nothing urgent. Just us and the stars.',combo:'Slow tide',order:'1012',win:'See? No rush. Perfect timing.',touch:'Right there. That’s the spot.',close:'The quiet feels warmer with you.'},
 {trait:'Charming thief',stunt:'Keep your eyes on the cookie…',hello:'Good news! I found your wallet.',hint:'Anything in a bag? With chocolate chips?',yum:'What cookies? You saw nothing.',taste:'I’ll stash the rest for later.',clean:'Fine. You can have the soap back.',sleep:'Keep an eye on my loot, yeah?',combo:'Pocket trick',order:'2010',win:'Stole the show. Split it fifty-fifty?',touch:'Hey, those pockets are private!',close:'I’d share my secret stash with you.'},
 {trait:'Tiny powerhouse',stunt:'Two reps. One for each cheek!',hello:'Spot me? I’m lifting my entire snack stash.',hint:'Something I can shake between sets?',yum:'Power shake! Watch my cheeks grow.',taste:'Saving that in my left cheek for leg day.',clean:'Who needs a sauna? Look at this fluff!',sleep:'My rest days have rest days.',combo:'Cheek press',order:'0102',win:'New record! You take the victory lap.',touch:'Ha! You found the tickle muscle.',close:'You’re the only one I trust to spot me.'},
 {trait:'Jungle drummer',stunt:'Catch the beat! Mind the peel!',hello:'Hear that bass? It’s my tummy.',hint:'Yellow, curved, comes in its own wrapper.',yum:'Banana! That’s my jam!',taste:'Crunchy. I can drum to that.',clean:'Bubble solo! Pop, pop, BOOM!',sleep:'One last lullaby on the bongos…',combo:'Knuckle roll',order:'2201',win:'That shook the whole canopy!',touch:'Tap twice and I’ll play the chorus.',close:'I saved you a seat on my favorite branch.'}
];
export const drill=form=>Array.from(friends[form].order,n=>moves[n]);
export const activities=['snack','care','train','rest'];
export function bond(p,form,today){
 const f=p.friends?.[form],hearts=f?.hearts||0;
 return {hearts,favorite:!!f?.favorite,done:f?.day===today?f.done:[],
  title:hearts>=20?'Soulmates':hearts>=8?'Best friends':hearts>=4?'Buddies':hearts?'Warming up':'New friends'};
}
// Only record a completed activity, once per friend and UTC day. Favorite discovery
// is independent so a second snack can reveal the favorite without farming hearts.
export function befriend(p,d,form,today,answer){
 const k=d.kind;
 if(!Number.isInteger(d.form)||d.form!==form||d.day!==today||!activities.includes(k))throw Error('Pet or day changed. Start the activity again.');
 if(k==='snack'&&(!Number.isInteger(d.snack)||!snacks[d.snack]))throw Error('Pick a treat.');
 if(k==='train'&&(d.answer!==answer||!Array.isArray(d.combo)||d.combo.length!==drill(form).length||!drill(form).every((m,i)=>d.combo[i]===m)))throw Error('Try the combo and final move again.');
 const b=bond(p,form,today),done=b.done.includes(k);
 p.friends??={};
 p.friends[form]={day:today,hearts:b.hearts+Number(!done),done:done?b.done:[...b.done,k],favorite:b.favorite||k==='snack'&&d.snack===form};
}
