/*
 * Theory Quest スコア・ステージ — ゲーム中枢（状態・譜面・判定）
 *
 * 同じファイルを 3 か所で使う：
 *   - Max [js]（tq_device.js が include する。ES5 のみで書く）
 *   - ブラウザの確認用ページ（stage/stage.html が読み込む）
 *   - node のテスト（tests/test_core.mjs）
 *
 * 時間の単位：
 *   - 譜面と時計は「拍」（Live の transport の拍位置）
 *   - 判定窓は「秒」。拍 → 秒は 60 / tempo
 * 入力は打鍵した瞬間の拍位置（スタンプ）で判定する。challenge 中の遅着は再集計する。
 * 拍差の秒換算は現在 tempo。変速をまたぐ過去入力の厳密な実時間積分は未対応。
 * S5 practice は拍によらず一問ずつ回答し、解説だけ wall 秒で3秒表示する（未回答の時間制限なし）。
 */
var TQCore = (function () {
  "use strict";

  var NAMES = { 0: ["ド", "C"], 1: ["ド♯", "C♯"], 2: ["レ", "D"], 3: ["レ♯", "D♯"], 4: ["ミ", "E"], 5: ["ファ", "F"],
    6: ["ファ♯", "F♯"], 7: ["ソ", "G"], 8: ["ソ♯", "G♯"], 9: ["ラ", "A"], 10: ["ラ♯", "A♯"], 11: ["シ", "B"] };
  var WIN = { perfect: 0.045, great: 0.090, good: 0.135 };   // ±秒
  var GRACE = 0.08;          // 窓を過ぎてから「弾き逃し」を確定するまでの猶予（秒）
  var CHORD_SECONDS = 0.08; // note-on collection; never wait for note-off
  var COUNT_BEATS = 4;       // カウントイン 1 小節
  var PRACTICE_EXPLAIN_SECONDS = 3; // S5 only: wall-clock explanation, independent of Live transport

  // ステージ 1：学習で教えた ド・ミ・ソ だけで譜面を作る（未学習の音は出さない）
  var STAGE1 = {
    id: "s1",
    title: "ドミソ・マーチ", description: "3つの音で、問いと返事のフレーズへ。", kind: "single",
    skill: "ド・ミ・ソの読み分け", rhythm: "上がる問い → 下がる返事 → 半拍のくり返し",
    learn: [
      { m: 60, q: "この音、どこにいる？",
        ok: "五線の下に<b>短い線（加線）</b>を1本足した音。ここが <b>ド（C）</b>！",
        hint: "五線のいちばん下より、もう1本下。短い線の上の音だよ。" },
      { m: 64, q: "じゃあ、これは？",
        ok: "<b>いちばん下の線</b>にのっている音は <b>ミ（E）</b>。",
        hint: "ドから「ド・レ・ミ」と、線と間を交互に1つずつ上がってみて。" },
      { m: 67, q: "最後！ ト音記号をよく見て。",
        ok: "<b>下から2本目の線</b>が <b>ソ（G）</b>。後半は<b>1拍に2回</b>弾く短い組をくり返すよ。問いと返事の間も拍を数えよう。<b>押す瞬間だけ</b>を採点するよ。",
        hint: "ト音記号の「うずの中心」がある線をさがしてみて。" }
    ],
    // M31: 2小節ずつ、導入 → 上がる問い・下がる返事 → 同じ半拍動機を2回 → 終止の変奏。
    // durationBeats は表示用。採点は打鍵の瞬間だけで、離鍵の長さは評価しない。
    chart: [[0,60],[2,64],[4,67],[6,64],
      [8,60],[9,64],[10,67],[11,67],[12,67],[13,64],[14,60],
      [16,67],[17,67],[18,64,{durationBeats:0.5}],[18.5,60,{durationBeats:0.5}],
      [20,67],[21,67],[22,64,{durationBeats:0.5}],[22.5,60,{durationBeats:0.5}],
      [24,60,{durationBeats:0.5}],[24.5,64,{durationBeats:0.5}],[25,67],[26,64,{durationBeats:0.5}],[26.5,67,{durationBeats:0.5}],[27,64],
      [28,60,{durationBeats:0.5}],[28.5,64,{durationBeats:0.5}],[29,60]],
    endBeat: 32
  };

  // M31: 前3ステージは同じ動機の反復・変奏・返事へ。全ステージを初めから選べる。
  var STAGE2 = {
    id: "s2", title: "レとファの道", description: "同じ問いから、少し違う返事を見つけよう。", kind: "single",
    skill: "5音の読譜と跳躍", rhythm: "問いの変奏 → 半拍の返事 → 同じ音を打ち直す",
    learn: [
      { m: 62, q: "ドとミのあいだは、何の音？", ok: "加線のドと、いちばん下の線のミ。その<b>あいだ</b>が <b>レ（D）</b>。", hint: "五線のいちばん下の線より、すぐ下の間を見てみよう。" },
      { m: 65, q: "ミとソのあいだの音は？", ok: "下から1本目と2本目の線の<b>あいだ</b>が <b>ファ（F）</b>。", hint: "ミのすぐ上。下から1番目の間だよ。" },
      { m: 60, q: "5つの音を下から確かめよう。これは？", ok: "五線の下の<b>短い加線</b>にのる音が <b>ド（C）</b>。", hint: "いちばん下の線より、もう1本下の短い線だよ。" },
      { m: 64, q: "いちばん下の線の音は？", ok: "いちばん下の線にのる音が <b>ミ（E）</b>。ド・レ・ミと上がるよ。", hint: "レのすぐ上。下から1本目の線だよ。" },
      { m: 67, q: "最後は、下から2本目の線！", ok: "下から2本目の線が <b>ソ（G）</b>。同じ問いでも、返事の終わりが変わるよ。<b>半拍の同じ音</b>は指を離して打ち直そう。空いた拍も数え、押す瞬間をそろえよう。", hint: "ト音記号のうずが巻きつく線を見てみよう。" }
    ],
    // AとA'は最後の音だけが違う。後半は4拍の短い返事と空拍を保ち、同音の再打鍵も読む。
    chart: [[0,60],[1,62],[2,64],[3,67],[4,67],[5,65],[6,62],
      [8,60],[9,62],[10,64],[11,67],[12,67],[13,65],[14,60],
      [16,64],[17,62],[18,60,{durationBeats:0.5}],[18.5,62,{durationBeats:0.5}],
      [20,64],[21,62],[22,60,{durationBeats:0.5}],[22.5,62,{durationBeats:0.5}],
      [24,65],[25,64],[26,62,{durationBeats:0.5}],[26.5,64,{durationBeats:0.5}],
      [28,67],[29,65],[30,64,{durationBeats:0.5}],[30.5,62,{durationBeats:0.5}],
      [32,67],[33,64],[34,65,{durationBeats:0.5}],[34.5,65,{durationBeats:0.5}],
      [36,67],[37,64],[38,65,{durationBeats:0.5}],[38.5,62,{durationBeats:0.5}],
      [40,60],[41,64],[42,67],[43,67],[44,65,{durationBeats:0.5}],[44.5,62,{durationBeats:0.5}],[45,60]],
    endBeat: 48
  };
  var STAGE3 = {
    id: "s3", title: "はじめての和音", description: "C・F・Gを、分けて重ねて切り替えよう。", kind: "chord",
    skill: "C・F・Gの三和音", rhythm: "分けて確かめる → 半拍の2音 → 和音で返す",
    learn: [
      { m:60, pitches:[60,64,67], spellings:["C4","E4","G4"], q:"ド・ミ・ソを、いっしょに押さえよう。",
        ok:"<b>ド・ミ・ソ</b>がドの長三和音 <b>C</b>。縦に並ぶ音は同時に、横に並ぶ音は順番に弾こう。",
        hint:"ド・ミ・ソの3つだけを押さえてね。学習では、1音ずつ確かめながら押さえても大丈夫。" },
      { m:69, q:"ソのすぐ上、線と線のあいだの音は？",
        ok:"<b>ラ（A）</b>。下から2本目と3本目の線の<b>あいだ</b>だよ。ファの和音で使う音。",
        hint:"ソの線から、ひとつ上の間。ソ・ラと読もう。" },
      { m:71, q:"五線のまんなかの線にある音は？",
        ok:"<b>シ（B）</b>。<b>下から3本目の線</b>だよ。ソの和音で使う音。",
        hint:"ソ・ラ・シ。まんなかの線まで、線と間を交互にたどろう。" },
      { m:65, pitches:[65,69,72], spellings:["F4","A4","C5"], q:"ファ・ラ・上のドを、いっしょに弾こう。",
        ok:"<b>ファ・ラ・ド</b>が長三和音 <b>F</b>。上のドは<b>下から3番目の間</b>。弾きやすいオクターブの同じ音名でも答えられるよ。",
        hint:"ファとラから、もう1つとばした上のドを加えるよ。余分な音は離してね。" },
      { m:67, pitches:[67,71,74], spellings:["G4","B4","D5"], q:"ソ・シ・上のレを、いっしょに弾こう。",
        ok:"<b>ソ・シ・レ</b>が長三和音 <b>G</b>。上のレは<b>下から4本目の線</b>。後半は<b>半拍ずつの単音2つ</b>に、和音で返事。縦の3音は<b>同時に</b>弾こう。押す瞬間だけを採点するよ。",
        hint:"ソとシに、上のドのすぐ上のレを加えるよ。学習ではゆっくりそろえて大丈夫。" }
    ],
    // C → F → G を分けて確かめたあと、3つの和音を取り替える。
    chart: [[0,60],[1,64],[2,67],[4,[60,64,67],{spellings:["C4","E4","G4"],label:"C"}],[6,[60,64,67],{spellings:["C4","E4","G4"],label:"C"}],
      [8,65],[9,69],[10,72],[12,[65,69,72],{spellings:["F4","A4","C5"],label:"F"}],[14,[65,69,72],{spellings:["F4","A4","C5"],label:"F"}],
      [16,67],[17,71],[18,74],[20,[67,71,74],{spellings:["G4","B4","D5"],label:"G"}],[22,[67,71,74],{spellings:["G4","B4","D5"],label:"G"}],
      [24,[60,64,67],{spellings:["C4","E4","G4"],label:"C"}],[26,[65,69,72],{spellings:["F4","A4","C5"],label:"F"}],[28,[67,71,74],{spellings:["G4","B4","D5"],label:"G"}],[30,67],
      [32,64,{durationBeats:0.5}],[32.5,67,{durationBeats:0.5}],[34,[60,64,67],{spellings:["C4","E4","G4"],label:"C"}],[36,69,{durationBeats:0.5}],[36.5,72,{durationBeats:0.5}],[38,[65,69,72],{spellings:["F4","A4","C5"],label:"F"}],
      [40,71,{durationBeats:0.5}],[40.5,74,{durationBeats:0.5}],[42,[67,71,74],{spellings:["G4","B4","D5"],label:"G"}],[44,[60,64,67],{spellings:["C4","E4","G4"],label:"C"}]],
    endBeat: 48
  };
  // Self-authored entrance-theory foundations, not a reproduction of Senzoku exam questions.
  var STAGE4 = {
    id:"s4", title:"音程ラボ", description:"長短・完全・減音程を、鍵盤で組み立てよう。", kind:"interval", recommendedTempo:96,
    learn:[
      {m:64,promptPitches:[60],promptSpellings:["C4"],spellings:["E4"],q:"ド（C）の上に、長3度の音を弾こう。",ok:"答えは <b>ミ（E）</b>。ド・レ・ミで3度、半音4つで<b>長3度</b>。",hint:"音名を3つ数えて、ドから半音4つ上の音を探そう。"},
      {m:63,promptPitches:[60],promptSpellings:["C4"],spellings:["Eb4"],q:"ド（C）の上に、短3度の音を弾こう。",ok:"答えは <b>ミ♭（E♭）</b>。3度の音名を保ち、長3度より半音1つ狭い<b>短3度</b>。",hint:"長3度のミを半音下げるよ。度数はド・レ・ミの3度のまま。"},
      {m:72,promptPitches:[65],promptSpellings:["F4"],spellings:["C5"],q:"ファ（F）の上に、完全5度の音を弾こう。",ok:"答えは <b>ド（C）</b>。ファ・ソ・ラ・シ・ドで5度、半音7つで<b>完全5度</b>。",hint:"ファから音名を5つ数えよう。鍵盤では半音7つ上だよ。"},
      {m:71,promptPitches:[62],promptSpellings:["D4"],spellings:["B4"],q:"レ（D）の上に、長6度の音を弾こう。",ok:"答えは <b>シ（B）</b>。レ・ミ・ファ・ソ・ラ・シで6度、半音9つで<b>長6度</b>。",hint:"レから6つ目の音名。半音9つになるように確かめよう。"},
      {m:77,promptPitches:[71],promptSpellings:["B4"],spellings:["F5"],q:"シ（B）の上に、減5度の音を弾こう。",ok:"答えは <b>ファ（F）</b>。シ・ド・レ・ミ・ファで5度、半音6つで<b>減5度</b>。",hint:"5度の音名はファ。完全5度より半音1つ狭い、半音6つだよ。"}
    ], chart:[], endBeat:34
  };
  var STAGE5 = {
    id:"s5", title:"調とスケール", description:"調号・小音階・平行調を、音で答えよう。", kind:"scale", recommendedTempo:92,
    learn:[
      {m:66,promptPitches:[],spellings:["F#4"],q:"ト長調（G major）の第7音は？",ok:"答えは <b>ファ♯（F♯）</b>。ト長調はソから始まり、調号はファ♯1つ。",hint:"ソ・ラ・シ・ド・レ・ミ・？。主音ソの半音下が第7音だよ。"},
      {m:70,promptPitches:[],spellings:["Bb4"],q:"ヘ長調（F major）の第4音は？",ok:"答えは <b>シ♭（B♭）</b>。ヘ長調の調号はシ♭1つ。ファ・ソ・ラ・シ♭と上がるよ。",hint:"ファから音名を4つ数えるとシ。ヘ長調の調号で半音下げよう。"},
      {m:68,promptPitches:[],spellings:["G#4"],q:"イ短調の和声的短音階、その第7音は？",ok:"答えは <b>ソ♯（G♯）</b>。和声的短音階は、自然的短音階の第7音を半音上げる。",hint:"イ短調の自然的短音階の第7音はソ。和声的短音階では半音上げるよ。"},
      {m:66,promptPitches:[],spellings:["F#4"],q:"イ短調の旋律的短音階、上行の第6音は？",ok:"答えは <b>ファ♯（F♯）</b>。旋律的短音階の上行は第6・第7音を半音上げる。下行は自然的短音階に戻るよ。",hint:"上行だけを考えよう。自然的短音階の第6音ファを半音上げるよ。"},
      {m:64,promptPitches:[],spellings:["E4"],q:"ト長調と同じ調号を持つ平行短調。その主音は？",ok:"答えは <b>ミ（E）</b>、ホ短調。長調の第6音を主音にすると、同じ調号の平行短調になるよ。ハ長調は♯・♭なし。第6音ラを主音にするとイ短調。",hint:"ト長調のソから6番目の音を探そう。同じ主音の短調（同主調）とは違うよ。"}
    ], chart:[], endBeat:38
  };
  var STAGE6 = {
    id:"s6", title:"コード・ミックス", description:"四和音・小節数・楽語をまとめて練習。", kind:"theory", recommendedTempo:108,
    learn:[
      {m:60,pitches:[60,64,67,71],promptPitches:[],spellings:["C4","E4","G4","B4"],q:"Cmaj7 の構成音を、いっしょに弾こう。",ok:"<b>ド・ミ・ソ・シ</b>。Cの長三和音に長7度のシを加えると <b>Cmaj7</b>。",hint:"根音Cから、長3度・完全5度・長7度を重ねよう。"},
      {m:60,pitches:[60,63,67,70],promptPitches:[],spellings:["C4","Eb4","G4","Bb4"],q:"Cm7 の構成音を、いっしょに弾こう。",ok:"<b>ド・ミ♭・ソ・シ♭</b>。短3度と短7度を持つ <b>Cm7</b>。",hint:"Cmaj7から第3音と第7音を、それぞれ半音下げるよ。"},
      {m:67,pitches:[67,71,74,77],promptPitches:[],spellings:["G4","B4","D5","F5"],q:"G7 の構成音を、いっしょに弾こう。",ok:"<b>ソ・シ・レ・ファ</b>。長三和音に短7度を足した、属七の和音 <b>G7</b>。",hint:"Gの長三和音はソ・シ・レ。そこへソから短7度上の音を足そう。"},
      {m:62,pitches:[62,65,69,72],promptPitches:[],spellings:["D4","F4","A4","C5"],q:"Dm7 の構成音を、いっしょに弾こう。",ok:"<b>レ・ファ・ラ・ド</b>。Dから短3度・完全5度・短7度を重ねた <b>Dm7</b>。",hint:"Dの短三和音に短7度を足すよ。白鍵だけでできる和音だよ。"},
      {m:65,pitches:[65,69,72,76],promptPitches:[],spellings:["F4","A4","C5","E5"],q:"Fmaj7 の構成音を、いっしょに弾こう。",ok:"<b>ファ・ラ・ド・ミ</b>。Fの長三和音に長7度を足した <b>Fmaj7</b>。",hint:"ファ・ラ・ドに、ファから長7度上の音を足そう。"},
      {m:64,answerKind:"choice",promptPitches:[],choices:[{m:60,label:"2小節"},{m:62,label:"4小節"},{m:64,label:"3小節"}],q:"4/4拍子で四分音符が12個続くと何小節？（弱起・反復なし）",ok:"答えは <b>3小節</b>。4/4拍子では四分音符4個が1小節。12 ÷ 4 = 3。",hint:"1小節に入る四分音符の数で、12を割ってみよう。"},
      {m:62,answerKind:"choice",promptPitches:[],choices:[{m:60,label:"だんだん強く"},{m:62,label:"だんだん遅く"},{m:64,label:"すぐに速く"}],q:"楽語 rit.（ritardando）の意味は？",ok:"答えは <b>だんだん遅く</b>。ritardando はテンポを徐々に遅くする指示。強弱の指示とは区別しよう。",hint:"rit. は速さを変える言葉だよ。だんだん速くする accelerando と対にして覚えよう。"}
    ], chart:[], endBeat:40
  };
  // m4l_14：S4/S5 のチャレンジは「問い（白い音符＋カード）を見て、答えの音を弾く」。答えは判定まで描かない。
  // 行 = [qid（問いの意味。重複禁止）, family（出題の配分）, qtype（結果の分類）, 分類名, 問いの音, 答えの綴り, カード1行目, カード2行目, 補足]
  // 綴りと調名は tests/test_m14_quiz.mjs の独立表で照合する（この表から期待値を計算しない）。
  var S4_POOL = [
    ["M3:C","M3","M3","長3度","C4","E4","長3度","上の音は？",""],
    ["M3:D","M3","M3","長3度","D4","F#4","長3度","上の音は？",""],
    ["M3:E","M3","M3","長3度","E4","G#4","長3度","上の音は？",""],
    ["M3:F","M3","M3","長3度","F4","A4","長3度","上の音は？",""],
    ["M3:G","M3","M3","長3度","G4","B4","長3度","上の音は？",""],
    ["M3:A","M3","M3","長3度","A4","C#5","長3度","上の音は？",""],
    ["M3:B","M3","M3","長3度","B4","D#5","長3度","上の音は？",""],
    ["m3:C","m3","m3","短3度","C4","Eb4","短3度","上の音は？",""],
    ["m3:D","m3","m3","短3度","D4","F4","短3度","上の音は？",""],
    ["m3:E","m3","m3","短3度","E4","G4","短3度","上の音は？",""],
    ["m3:F","m3","m3","短3度","F4","Ab4","短3度","上の音は？",""],
    ["m3:G","m3","m3","短3度","G4","Bb4","短3度","上の音は？",""],
    ["m3:A","m3","m3","短3度","A4","C5","短3度","上の音は？",""],
    ["m3:B","m3","m3","短3度","B4","D5","短3度","上の音は？",""],
    ["P5:C","P5","P5","完全5度","C4","G4","完全5度","上の音は？",""],
    ["P5:D","P5","P5","完全5度","D4","A4","完全5度","上の音は？",""],
    ["P5:E","P5","P5","完全5度","E4","B4","完全5度","上の音は？",""],
    ["P5:F","P5","P5","完全5度","F4","C5","完全5度","上の音は？",""],
    ["P5:G","P5","P5","完全5度","G4","D5","完全5度","上の音は？",""],
    ["P5:A","P5","P5","完全5度","A4","E5","完全5度","上の音は？",""],
    ["P5:B","P5","P5","完全5度","B4","F#5","完全5度","上の音は？",""],
    ["M6:C","M6","M6","長6度","C4","A4","長6度","上の音は？",""],
    ["M6:D","M6","M6","長6度","D4","B4","長6度","上の音は？",""],
    ["M6:E","M6","M6","長6度","E4","C#5","長6度","上の音は？",""],
    ["M6:F","M6","M6","長6度","F4","D5","長6度","上の音は？",""],
    ["M6:G","M6","M6","長6度","G4","E5","長6度","上の音は？",""],
    ["M6:A","M6","M6","長6度","A4","F#5","長6度","上の音は？",""],
    ["M6:B","M6","M6","長6度","B4","G#5","長6度","上の音は？",""],
    ["d5:C","d5","d5","減5度","C4","Gb4","減5度","上の音は？",""],
    ["d5:D","d5","d5","減5度","D4","Ab4","減5度","上の音は？",""],
    ["d5:E","d5","d5","減5度","E4","Bb4","減5度","上の音は？",""],
    ["d5:G","d5","d5","減5度","G4","Db5","減5度","上の音は？",""],
    ["d5:A","d5","d5","減5度","A4","Eb5","減5度","上の音は？",""],
    ["d5:B","d5","d5","減5度","B4","F5","減5度","上の音は？",""]
  ];
  var S5_POOL = [
    ["deg:G:2","degG","deg:G:2","ト長調の第2音","G4","A4","ト長調","第2音は？",""],
    ["deg:G:3","degG","deg:G:3","ト長調の第3音","G4","B4","ト長調","第3音は？",""],
    ["deg:G:4","degG","deg:G:4","ト長調の第4音","G4","C5","ト長調","第4音は？",""],
    ["deg:G:5","degG","deg:G:5","ト長調の第5音","G4","D5","ト長調","第5音は？",""],
    ["deg:G:6","degG","deg:G:6","ト長調の第6音","G4","E5","ト長調","第6音は？",""],
    ["deg:G:7","degG","deg:G:7","ト長調の第7音","G4","F#5","ト長調","第7音は？",""],
    ["deg:F:2","degF","deg:F:2","ヘ長調の第2音","F4","G4","ヘ長調","第2音は？",""],
    ["deg:F:3","degF","deg:F:3","ヘ長調の第3音","F4","A4","ヘ長調","第3音は？",""],
    ["deg:F:4","degF","deg:F:4","ヘ長調の第4音","F4","Bb4","ヘ長調","第4音は？",""],
    ["deg:F:5","degF","deg:F:5","ヘ長調の第5音","F4","C5","ヘ長調","第5音は？",""],
    ["deg:F:6","degF","deg:F:6","ヘ長調の第6音","F4","D5","ヘ長調","第6音は？",""],
    ["deg:F:7","degF","deg:F:7","ヘ長調の第7音","F4","E5","ヘ長調","第7音は？",""],
    ["harm:A:7","harmA","harm7","イ短調（和声的短音階）の第7音","A4","G#5","イ短調・和声的","第7音は？",""],
    ["harm:A:6","harmA","harm6","イ短調（和声的短音階）の第6音","A4","F5","イ短調・和声的","第6音は？",""],
    ["mel:A:6","melA","mel6","イ短調（旋律的短音階・上行）の第6音","A4","F#5","イ短調・旋律的","上行の第6音は？",""],
    ["mel:A:7","melA","mel7","イ短調（旋律的短音階・上行）の第7音","A4","G#5","イ短調・旋律的","上行の第7音は？",""],
    ["rel:G","rel","rel","平行調の主音","G4","E4","ト長調の平行調","主音は？","ホ短調"],
    ["rel:F","rel","rel","平行調の主音","F4","D4","ヘ長調の平行調","主音は？","ニ短調"],
    ["rel:C","rel","rel","平行調の主音","C4","A4","ハ長調の平行調","主音は？","イ短調"]
  ];
  function quizItems(rows, role) {
    return rows.map(function (r) { return { qid:r[0], family:r[1], qtype:r[2], typeLabel:r[3], prompt:r[4], answer:r[5], card:[r[6], r[7]], note:r[8], role:role }; });
  }
  // 最初の 5 問は学習と同じ問い（ウォームアップ、固定）。残りは種から再現できる抽選。family ごとに全体で 2 問以上。
  // S4 は 1 種の音程が偏って続かないよう family ごとに最多 4 問（S5 は 19 問から 18 問を使うので上限なし）。
  STAGE4.quiz = { items:quizItems(S4_POOL, "基"), warmup:["M3:C","m3:C","P5:F","M6:D","d5:B"], total:16, spacing:2, minPerFamily:2, maxPerFamily:4 };
  STAGE5.quiz = { items:quizItems(S5_POOL, "主"), warmup:["deg:G:7","deg:F:4","harm:A:7","mel:A:6","rel:G"], total:18, spacing:2, minPerFamily:2 };
  var chordBeats=[0,2,4,6,8,10,12,14,16,18,20,22,26,30,34,36], chordNames=["Cmaj7","Cm7","G7","Dm7","Fmaj7"];
  for(var i6=0;i6<chordBeats.length;i6++) {
    var l6=STAGE6.learn[i6%5], single=(i6===5 || i6===10 || i6===14);
    STAGE6.chart.push([chordBeats[i6],single?l6.m:l6.pitches.slice(),{spellings:single?[l6.spellings[0]]:l6.spellings.slice(),label:single?"根音 "+chordNames[i6%5]:chordNames[i6%5]}]);
  }
  STAGE1.recommendedTempo=104; STAGE2.recommendedTempo=108; STAGE3.recommendedTempo=100;
  var STAGES = [STAGE1, STAGE2, STAGE3, STAGE4, STAGE5, STAGE6];

  function pc(m) { return ((m % 12) + 12) % 12; }
  var LETTER_PC = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 }, RNG_M = 2147483647;
  function spellingMidi(sp) {
    var a = /^([A-G])(#|b)?(-?\d+)$/.exec(sp);
    if (!a) throw new Error("TQ quiz: bad spelling " + sp);
    return (+a[3] + 1) * 12 + LETTER_PC[a[1]] + (a[2] === "#" ? 1 : a[2] === "b" ? -1 : 0);
  }
  function stageNoOf(st) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === st.id) return i + 1; return 0; }
  // 乗算合同法（Park–Miller）。積は 2^53 未満なので ES5 の数値で正確。
  function quizSeed(base, stageNo, attempt) {
    var s = ((Math.floor(Math.abs(+base || 0)) % RNG_M) + stageNo * 7919 + attempt * 104729) % RNG_M;
    return s > 0 ? s : RNG_M - 1;
  }
  function rngFrom(seed) { var s = seed; return function () { s = (s * 16807) % RNG_M; return (s - 1) / (RNG_M - 1); }; }
  function buildQuiz(st, base, attempt) {
    var q = st.quiz, byId = {}, families = [], i, it;
    for (i = 0; i < q.items.length; i++) {
      it = q.items[i];
      if (byId[it.qid]) throw new Error("TQ quiz: duplicate qid " + it.qid);
      byId[it.qid] = it;
      if (families.indexOf(it.family) < 0) families.push(it.family);
    }
    var seq = [], used = {}, count = {}, nodes = 0;
    function put(x) { seq.push(x); used[x.qid] = true; count[x.family] = (count[x.family] || 0) + 1; }
    function undo() { var x = seq.pop(); delete used[x.qid]; count[x.family]--; }
    function lastPc() { return seq.length ? pc(spellingMidi(seq[seq.length - 1].answer)) : -1; }
    function lacking() { var k = 0; for (var f = 0; f < families.length; f++) { var c = count[families[f]] || 0; if (c < q.minPerFamily) k += q.minPerFamily - c; } return k; }
    for (i = 0; i < q.warmup.length; i++) {
      it = byId[q.warmup[i]];
      if (!it) throw new Error("TQ quiz: unknown warmup " + q.warmup[i]);
      if (pc(spellingMidi(it.answer)) === lastPc()) throw new Error("TQ quiz: adjacent warmup answers share a pc at " + it.qid);
      put(it);
    }
    var seed = quizSeed(base, stageNoOf(st), attempt), rnd = rngFrom(seed), cand = [];
    for (i = 0; i < q.items.length; i++) if (!used[q.items[i].qid]) cand.push(q.items[i]);
    for (i = cand.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp; }
    // 深さ優先で並べる：qid 重複なし、隣り合う答えの音級は別、残りの枠で family の不足を必ず埋められる場合だけ進む。
    function search() {
      if (seq.length === q.total) return lacking() === 0;
      var prev = lastPc();
      for (var c = 0; c < cand.length; c++) {
        var x = cand[c];
        if (used[x.qid] || pc(spellingMidi(x.answer)) === prev || (q.maxPerFamily && (count[x.family] || 0) >= q.maxPerFamily)) continue;
        if (++nodes > 100000) throw new Error("TQ quiz: search limit for " + st.id);
        put(x);
        if (lacking() <= q.total - seq.length && search()) return true;
        undo();
      }
      return false;
    }
    if (!search()) throw new Error("TQ quiz: constraints cannot be met for " + st.id);
    var chart = [], qids = [];
    for (i = 0; i < seq.length; i++) {
      it = seq[i]; qids.push(it.qid);
      chart.push([i * q.spacing, spellingMidi(it.answer), { qid:it.qid, family:it.family, qtype:it.qtype, typeLabel:it.typeLabel, hide:true, role:it.role,
        prompt:{ m:spellingMidi(it.prompt), spelling:it.prompt }, card:it.card.slice(), note:it.note, spellings:[it.answer], label:it.card.join(" ") }]);
    }
    return { base:base, attempt:attempt, seed:seed, qids:qids, chart:chart };
  }
  // stage.chart はシード 0・試行 0 の静的な見本。実際のチャレンジと自動演奏は、core が試行ごとに作る譜面を使う。
  STAGE4.chart = buildQuiz(STAGE4, 0, 0).chart; STAGE5.chart = buildQuiz(STAGE5, 0, 0).chart;

  function nameOf(m) { return NAMES[pc(m)]; }
  function pitchesOf(value) { return Object.prototype.toString.call(value) === "[object Array]" ? value.slice() : [value]; }
  function lessonPitches(l) { return l.pitches ? l.pitches.slice() : [l.m]; }
  function pitchClasses(notes) {
    var seen = {}, out = [];
    for (var i = 0; i < notes.length; i++) { var n = pc(notes[i]); if (!seen[n]) { seen[n] = true; out.push(n); } }
    return out.sort(function (a,b) { return a-b; });
  }
  function samePitches(a,b) { return pitchClasses(a).join(",") === pitchClasses(b).join(","); }
  function noteKey(n) { return n.pitches.join(","); }
  function learningMeta(ev,l) {
    if(l.promptPitches) ev.promptPitches=l.promptPitches.slice();
    if(l.spellings) ev.spellings=l.spellings.slice();
    if(l.promptSpellings) ev.promptSpellings=l.promptSpellings.slice();
    if(l.answerKind) ev.answerKind=l.answerKind;
    if(l.choices) ev.choices=l.choices.map(function(c){return {m:c.m,label:c.label};});
    return ev;
  }

  // S5 の解説は答えの言い直しではなく、調号・音階・平行調からの求め方を示す。
  var PRACTICE_EXPLANATIONS = {
    "deg:G:2":"ト長調の調号はファ♯1つで、ソを第1音としてソ・ラと数えると、第2音はラになる。",
    "deg:G:3":"ト長調はファだけに♯が付くので、ソ・ラ・シと数えた第3音のシは、そのままの高さで弾く。",
    "deg:G:4":"ト長調の調号はファ♯で、ソ・ラ・シ・ドと数えると第4音はドになり、シからドへは半音で進む。",
    "deg:G:5":"ト長調ではソを第1音としてソ・ラ・シ・ド・レと数えるので、第5音はレになる。",
    "deg:G:6":"ト長調の音階をソ・ラ・シ・ド・レ・ミとたどると、第6音はミになり、調号の♯が付くファとは区別する。",
    "deg:G:7":"ト長調の調号でファに♯を付けると、第7音のファ♯から主音ソへ半音で進む導音になる。",
    "deg:F:2":"ヘ長調の調号はシ♭1つで、ファを第1音としてファ・ソと数えると、第2音はソになる。",
    "deg:F:3":"ヘ長調はシだけに♭が付くので、ファ・ソ・ラと数えた第3音のラは、そのままの高さで弾く。",
    "deg:F:4":"長音階の第3音と第4音は半音になるため、ヘ長調ではラの次のシを半音下げてシ♭にする。",
    "deg:F:5":"ヘ長調の音階をファ・ソ・ラ・シ♭・ドとたどると、第5音はドになり、シの♭を忘れずに数える。",
    "deg:F:6":"ヘ長調の調号はシ♭で、ファ・ソ・ラ・シ♭・ド・レと数えると、第6音はレになる。",
    "deg:F:7":"ヘ長調の第7音はミで、主音ファの半音下にある導音となり、調号の♭が付くシとは区別する。",
    "harm:A:6":"和声的短音階は自然的短音階の第7音だけを半音上げるので、イ短調の第6音のファは変わらない。",
    "harm:A:7":"和声的短音階では自然的短音階の第7音ソを半音上げ、ソ♯から主音ラへ半音で進む導音を作る。",
    "mel:A:6":"旋律的短音階の上行では第6音と第7音を半音上げ、ファ♯・ソ♯・ラと滑らかに主音へ進む。",
    "mel:A:7":"旋律的短音階の上行では第6音と第7音を半音上げるので、ソ♯から主音ラへ半音で進む。",
    "rel:G":"平行調は調号を共有し、長調の第6音が短調の主音になるため、ト長調の第6音ミを主音とするホ短調を求める。",
    "rel:F":"ヘ長調と同じシ♭の調号を使う平行短調は、長調の第6音レを主音にしたニ短調になる。",
    "rel:C":"ハ長調の第6音ラを主音にすると、同じく調号のないイ短調になり、主音が同じハ短調とは区別する。"
  };
  function practiceExplanation(qid) {
    if (!Object.prototype.hasOwnProperty.call(PRACTICE_EXPLANATIONS, qid)) throw new Error("Missing S5 explanation: " + qid);
    return PRACTICE_EXPLANATIONS[qid];
  }

  function create(opt) {
    opt = opt || {};
    var emit = opt.emit || function () {};
    var wall = opt.wall || function () { return new Date().getTime() / 1000; };
    var stage = opt.stage || STAGE1;
    var held = {}, pendingChord = null;
    // Physical key history survives game-phase clearing; only S5 uses it to require release.
    var physicalHeld = {};
    // S4/S5：題単は core のインスタンスごと。種は opt.seed（0 も可）、なければ時計から。
    var quizBase = opt.seed != null && isFinite(+opt.seed) ? Math.floor(Math.abs(+opt.seed)) % RNG_M : Math.floor(wall() * 1000) % RNG_M;
    var quizAttempt = 0, activeQuiz = null;
    function quizInfo() { return { base:activeQuiz.base, attempt:activeQuiz.attempt, seed:activeQuiz.seed, qids:activeQuiz.qids.slice() }; }
    function stageIndex() { for (var i=0; i<STAGES.length; i++) if (STAGES[i].id === stage.id) return i+1; return 0; }
    function stageMeta() { return { stageId: stage.id, stageTitle: stage.title, stageIndex: stageIndex(), recommendedTempo:stage.recommendedTempo || 104 }; }
    function attachStage(ev) { var meta=stageMeta(); for(var k in meta) ev[k]=meta[k]; return ev; }
    function clearInput() { held = {}; pendingChord = null; }
    function heldNotes() { var out=[]; for(var m in held) if(held[m]) out.push(+m); return out.sort(function(a,b){return a-b;}); }
    function physicalNotes() { var out=[]; for(var m in physicalHeld) if(physicalHeld[m]) out.push(+m); return out.sort(function(a,b){return a-b;}); }
    function validNote(m) { return typeof m === "number" && isFinite(m) && Math.floor(m) === m && m >= 0 && m <= 127; }

    var clock = { beat: 0, tempo: 120, run: false, valid: false, wall: null };
    var S = {
      phase: "title", stageId: stage.id, calib: 0, names: "both",
      learnIdx: 0, learnState: "ask", wrongs: 0, explainAt: 0,
      startBeat: 0, countBeat: 0, notes: [], stats: null,
      combo: 0, maxCombo: 0, score: 0, lastJudged: null, result: null, msg: "", practice: null
    };

    function secs(beats) { return beats * 60 / clock.tempo; }

    function resetStats() {
      S.stats = { per: 0, gre: 0, goo: 0, mis: 0, pitchOk: 0, pitchNg: 0, early: 0, late: 0, wrongBy: {}, missBy: {} };
      S.combo = 0; S.maxCombo = 0; S.score = 0; S.lastJudged = null;
    }
    resetStats();

    function setPhase(p, extra) {
      if (S.phase !== p) clearInput();
      if (p !== "practice") S.practice = null;
      S.phase = p;
      var ev = attachStage({ t: "phase", phase: p });
      if (extra) for (var k in extra) ev[k] = extra[k];
      emit(ev);
    }

    /* ---------- 学習 ---------- */
    function goLearn() {
      clearInput(); S.result = null;
      resetStats();
      S.learnIdx = 0;
      setPhase("learn");
      askLearn();
    }
    function askLearn() {
      var L = stage.learn[S.learnIdx];
      S.learnState = "ask"; S.wrongs = 0; held = {};
      emit(learningMeta({ t: "learnQ", idx: S.learnIdx, total: stage.learn.length, m: L.m, pitches: lessonPitches(L), q: L.q },L));
    }
    function learnChordProgress(L) {
      var wanted=lessonPitches(L), played=heldNotes(), wantPC=pitchClasses(wanted), gotPC=pitchClasses(played);
      var missing=wanted.filter(function(m){return gotPC.indexOf(pc(m))<0;});
      var extra=played.filter(function(m){return wantPC.indexOf(pc(m))<0;});
      emit(learningMeta({ t:"learnProgress", idx:S.learnIdx, m:L.m, pitches:wanted, playedPitches:played,
        missingPitches:missing, extraPitches:extra, hint:extra.length ? "ほかの音を離して、必要な音だけにしてみよう。" : "あと " + missing.map(function(m){var at=wanted.indexOf(m);return L.spellings?L.spellings[at]:nameOf(m)[0];}).join("・") + " を押さえてみよう。" },L));
    }
    function learnNote(m, releasing) {
      var L = stage.learn[S.learnIdx], wanted=lessonPitches(L), chord=wanted.length>1;
      if (S.learnState === "ask") {
        if(L.answerKind==="choice" && !L.choices.some(function(c){return pc(c.m)===pc(m);})) {
          if(!releasing)emit(learningMeta({t:"learnProgress",idx:S.learnIdx,m:L.m,pitches:wanted,playedPitches:[m],missingPitches:[],extraPitches:[],hint:"選択肢にある鍵盤かボタンで答えてね。"},L));
          return;
        }
        var ok=chord ? samePitches(heldNotes(),wanted) : !releasing && pc(m)===pc(L.m);
        if (ok) {
          S.learnState = "explain"; S.explainAt = wall();
          emit(learningMeta({ t: "learnOk", idx: S.learnIdx, m: L.m, pitches:wanted, ok: L.ok, last: S.learnIdx === stage.learn.length - 1 },L));
        } else if(chord) {
          learnChordProgress(L); // Incomplete / extra held notes are guidance, never a learning penalty.
        } else if(!releasing) {
          S.wrongs++;
          emit(learningMeta({ t: "learnWrong", idx: S.learnIdx, m: L.m, pitches:wanted, played: m, playedPitches:[m], wrongs: S.wrongs, hint: L.hint, guide: S.wrongs >= 2 },L));
        }
      } else if (S.learnState === "explain" && !releasing) {
        // Chord explanations use Next: rolling/releasing the held chord must not skip them.
        if (!chord && L.answerKind!=="choice" && pc(m) === pc(L.m) && wall() - S.explainAt >= 0.6) learnNext();
      }
    }
    function learnNext() {
      if (S.phase !== "learn" || S.learnState !== "explain") return;
      S.learnIdx++;
      if (S.learnIdx < stage.learn.length) askLearn();
      else goReady("learn");
    }

    /* ---------- チャレンジ ---------- */
    function goReady(from) {
      if (stage.id === "s5") { goPractice(from); return; }
      clearInput(); S.result = null;
      // 新しい試行＝学習から・「チャレンジ」・「もう一度」。停止/ジャンプでの組み直し（abort）は同じ題単を使う。
      if (!stage.quiz) activeQuiz = null;
      else if (from !== "abort" || !activeQuiz) { quizAttempt++; activeQuiz = buildQuiz(stage, quizBase, quizAttempt); }
      resetStats();
      S.notes = [];
      S.startBeat = 0; S.countBeat = 0;
      S.msg = clock.run ? "" : "Live の再生ボタン（スペースキー）を押すとカウントが始まるよ";
      var readyExtra = { from: from || "", msg: S.msg, running: clock.run };
      if (activeQuiz) readyExtra.quiz = quizInfo();
      setPhase("ready", readyExtra);
      if (clock.run && clock.valid) arm();
    }

    /* ---------- S5：一問ずつ、時間制限なし ---------- */
    function practicePayload() {
      var p = S.practice, n = S.notes[p.idx], explaining = p.state === "explain";
      var promptHit = explaining && !n.pitchOk && pc(n.played) === pc(n.meta.prompt.m);
      return {
        idx:p.idx, total:S.notes.length, state:p.state, i:n.i, m:n.m, pitches:n.pitches.slice(), meta:n.meta,
        needsRelease:p.needsRelease, heldPitches:physicalNotes(), explainSeconds:PRACTICE_EXPLAIN_SECONDS,
        remainingSeconds:explaining ? Math.max(0, Math.min(PRACTICE_EXPLAIN_SECONDS, PRACTICE_EXPLAIN_SECONDS - (wall() - p.answerAt))) : null,
        pitchOk:explaining ? n.pitchOk : null, played:explaining ? n.played : null,
        playedPitches:explaining ? n.playedPitches.slice() : [],
        promptHit:!!promptHit,
        explanation:explaining ? (promptHit ? "主音そのものを弾いたよ。" : "") + practiceExplanation(n.meta.qid) : ""
      };
    }
    function emitPracticeQuestion() {
      emit(attachStage({t:"practiceQ", practice:practicePayload(), mode:"selfPaced"}));
    }
    function practiceKeys() {
      emit(attachStage({t:"practiceKeys", needsRelease:S.practice.needsRelease, heldPitches:physicalNotes()}));
    }
    function goPractice(from) {
      clearInput(); S.result = null; S.msg = "";
      quizAttempt++; activeQuiz = buildQuiz(stage, quizBase, quizAttempt);
      resetStats(); S.startBeat = 0; S.countBeat = 0; S.notes = [];
      for (var i = 0; i < activeQuiz.chart.length; i++) {
        var row = activeQuiz.chart[i], ns = pitchesOf(row[1]);
        S.notes.push({i:i, b:row[0], m:ns[0], pitches:ns, meta:row[2], done:false, grade:null});
      }
      S.practice = {idx:0, state:"ask", needsRelease:physicalNotes().length > 0, answerAt:null};
      setPhase("practice", {from:from || "", mode:"selfPaced", quiz:quizInfo(), practice:practicePayload()});
      emitPracticeQuestion();
    }
    function practiceNote(m, repeated) {
      var p = S.practice;
      if (p.state !== "ask" || p.needsRelease || repeated) return;
      var n = S.notes[p.idx], ok = pc(m) === pc(n.m);
      n.done = true; n.pitchOk = ok; n.played = m; n.playedPitches = [m]; n.auto = false;
      S.lastJudged = n;
      if (ok) {
        S.stats.pitchOk++; S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); S.score += 1000;
      } else {
        S.stats.pitchNg++; S.stats.wrongBy[noteKey(n)] = (S.stats.wrongBy[noteKey(n)] || 0) + 1; S.combo = 0;
      }
      p.state = "explain"; p.answerAt = wall();
      emit(attachStage({t:"practiceAnswer", mode:"selfPaced", practice:practicePayload(), score:S.score, combo:S.combo}));
    }
    function tickPractice(now) {
      var p = S.practice;
      if (p.state !== "explain" || now - p.answerAt < PRACTICE_EXPLAIN_SECONDS - 1e-9) return;
      if (p.idx + 1 >= S.notes.length) { finish(); return; }
      p.idx++; p.state = "ask"; p.answerAt = null; p.needsRelease = physicalNotes().length > 0;
      emitPracticeQuestion();
    }
    function arm() {
      var b = clock.beat;
      var bar = Math.ceil(b / 4 - 1e-9) * 4;
      if (bar - b < 0.5) bar += 4;              // 次の小節頭まで近すぎるときは 1 小節あとから
      S.countBeat = bar;
      S.startBeat = bar + COUNT_BEATS;
      S.notes = [];
      var chart = activeQuiz ? activeQuiz.chart : stage.chart;
      for (var i = 0; i < chart.length; i++) {
        var ns = pitchesOf(chart[i][1]);
        S.notes.push({ i: i, b: chart[i][0], m: ns[0], pitches: ns, meta:chart[i][2] || null, done: false, grade: null });
      }
      var chalExtra = {
        countBeat: S.countBeat, startBeat: S.startBeat, endBeat: stage.endBeat,
        notes: S.notes.map(function (n) { return [n.i, n.b, n.m, "", n.pitches.slice(), n.meta]; })
      };
      if (activeQuiz) chalExtra.quiz = quizInfo();
      setPhase("challenge", chalExtra);
    }
    function abortChallenge(reason) {
      var msg = reason === "stop" ? "Live が止まったので、はじめからやり直すよ。もう一度再生してね。"
              : "再生位置がジャンプしたので、はじめからやり直すよ。";
      goReady("abort");
      S.msg = msg;
      emit({ t: "notice", msg: msg });
    }

    // どの音の miss が後から訂正されても、譜面順にコンボとスコアを再計算する。
    // 短い譜面なので、到着順に状態を積み上げるより譜面順の再集計が明確。
    function recount() {
      resetStats();
      var st = S.stats;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (!n.done) continue;
        S.lastJudged = n;
        if (n.grade === "miss") {
          st.mis++; st.missBy[noteKey(n)] = (st.missBy[noteKey(n)] || 0) + 1;
          S.combo = 0;
          continue;
        }
        st[{ perfect: "per", great: "gre", good: "goo" }[n.grade]]++;
        if (n.grade !== "perfect") { if (n.dev < 0) st.early++; else st.late++; }
        if (n.pitchOk) {
          st.pitchOk++; S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
          S.score += { perfect: 1000, great: 700, good: 400 }[n.grade] + Math.min(S.combo, 50) * 10;
        } else {
          st.pitchNg++; st.wrongBy[noteKey(n)] = (st.wrongBy[noteKey(n)] || 0) + 1;
          S.combo = 0;
          S.score += { perfect: 300, great: 200, good: 100 }[n.grade];
        }
      }
    }

    function flushChord() {
      if (!pendingChord) return;
      var p=pendingChord; pendingChord=null;
      judge(p.n,p.played[0],p.dev,p.revise,p.played);
    }
    function collectChord(m,stamp) {
      var p=pendingChord;
      if (!p) return false;
      var relative=secs(stamp-p.firstStamp);
      var noteDev=secs(stamp-(S.startBeat+p.n.b))-S.calib;
      if (relative < -1e-9 || relative > CHORD_SECONDS+1e-9 || Math.abs(noteDev)>WIN.good+1e-9) return false;
      if (pitchClasses(p.played).indexOf(pc(m))<0) p.played.push(m);
      emit({ t:"chordProgress", i:p.n.i, m:p.n.m, pitches:p.n.pitches.slice(), playedPitches:p.played.slice() });
      return true;
    }
    function chalNote(m, stamp) {
      // Keep collecting note-ons before judging, so an extra fourth pitch cannot be ignored.
      // The deadline uses reception wall time; all membership/timing uses transport stamps.
      if (pendingChord) {
        if (wall()-pendingChord.firstWall <= CHORD_SECONDS+1e-9 && collectChord(m,stamp)) return;
        flushChord();
      }
      // カウント中の先行打鍵も通常と同じ秒窓・補正で検査する。
      if (secs(stamp - S.startBeat) - S.calib < -WIN.good) {
        emit({ t: "free", m: m, why: "count" }); return;
      }
      var best = null, bd = 9;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        var claimable = !n.done || (n.grade === "miss" && n.auto);
        if (!claimable) continue;
        var d = secs(stamp - (S.startBeat + n.b)) - S.calib;
        if (Math.abs(d) <= WIN.good && Math.abs(d) < Math.abs(bd)) { best = n; bd = d; }
      }
      if (!best) { emit({ t: "free", m: m, why: "none" }); return; }
      if(best.pitches.length>1) {
        pendingChord={ n:best, firstStamp:stamp, firstWall:wall(), dev:bd, revise:best.done, played:[m] };
        emit({ t:"chordProgress", i:best.i, m:best.m, pitches:best.pitches.slice(), playedPitches:[m] });
      } else judge(best, m, bd, best.done);
    }

    function judge(n, m, d, revise, playedPitches) {
      var ad = Math.abs(d);
      var grade = ad <= WIN.perfect ? "perfect" : ad <= WIN.great ? "great" : "good";
      playedPitches=playedPitches || [m];
      var pitchOk = samePitches(playedPitches,n.pitches);
      n.done = true; n.grade = grade; n.pitchOk = pitchOk; n.played = m; n.playedPitches=playedPitches.slice(); n.dev = d; n.auto = false;
      recount();
      // 過去の訂正では大技をさかのぼって再生しない。表示する合計は再集計済み。
      var big = !revise && pitchOk && S.combo > 0 && S.combo % 5 === 0;
      var jev = { t: "judge", i: n.i, m: n.m, pitches:n.pitches.slice(), meta:n.meta, played: m, playedPitches:playedPitches.slice(), grade: grade, pitchOk: pitchOk, dev: Math.round(d * 1000),
             combo: S.combo, score: S.score, big: big, revise: !!revise };
      // 問いの音（基準音・主音）そのものを弾いた誤答。表示の手がかりだけで、評価は変えない。
      if (n.meta && n.meta.prompt) jev.promptHit = !pitchOk && pc(m) === pc(n.meta.prompt.m);
      emit(jev);
    }

    function expire(n) {
      n.done = true; n.grade = "miss"; n.auto = true;
      recount();
      emit({ t: "judge", i: n.i, m: n.m, pitches:n.pitches.slice(), meta:n.meta, played: null, playedPitches:[], grade: "miss", pitchOk: null, dev: null,
             combo: S.combo, score: S.score, big: false, revise: false });
    }

    function finish() {
      var st = S.stats, tot = S.notes.length || stage.chart.length, selfPaced = S.phase === "practice" && stage.id === "s5";
      var answered = st.pitchOk + st.pitchNg;
      var res = {
        total: tot, answered: answered, pitchOk: st.pitchOk, pitchNg: st.pitchNg, miss: st.mis,
        // 読譜：弾いた音のうち正しかった割合。1 音も弾いていなければ評価しない
        pitchPct: answered ? Math.round(100 * st.pitchOk / answered) : null,
        // リズム：全音符に対するタイミング（音の正誤とは独立）
        rhythmPct: Math.round(100 * (st.per + st.gre * 0.7 + st.goo * 0.4) / tot),
        per: st.per, gre: st.gre, goo: st.goo, early: st.early, late: st.late,
        wrongBy: st.wrongBy, missBy: st.missBy, noteMeta:{}, maxCombo: S.maxCombo, score: S.score
      };
      res.pitchRank = res.pitchPct == null ? null : rank(res.pitchPct);
      res.coverageLow = answered < tot * 0.5;   // 半分未満しか弾いていない → 読譜の数字は参考値
      res.rhythmRank = rank(res.rhythmPct);
      if (selfPaced) { res.mode = "selfPaced"; res.rhythmPct = null; res.rhythmRank = null; }
      if (activeQuiz) {
        // S4/S5：問いの分類ごとの集計。分類名だけを持ち、答えの音（綴り）を分類に結びつけない。
        res.quiz = quizInfo(); res.byType = [];
        var at = {};
        for (var qi = 0; qi < S.notes.length; qi++) {
          var qn = S.notes[qi], qm = qn.meta; if (!qm || !qm.qtype) continue;
          var row = at[qm.qtype];
          if (!row) { row = at[qm.qtype] = { qtype:qm.qtype, label:qm.typeLabel, total:0, ok:0, ng:0, miss:0 }; res.byType.push(row); }
          row.total++;
          if (!qn.done || qn.grade === "miss") row.miss++; else if (qn.pitchOk) row.ok++; else row.ng++;
        }
      } else for(var mi=0;mi<S.notes.length;mi++) if(S.notes[mi].meta)res.noteMeta[noteKey(S.notes[mi])]=S.notes[mi].meta;
      attachStage(res);
      S.result = res;
      setPhase("result", { result: res });
    }
    function rank(p) { return p >= 95 ? "S" : p >= 85 ? "A" : p >= 70 ? "B" : "C"; }

    /* ---------- 外から呼ぶ ---------- */
    var api = {
      // 鍵盤の打鍵。stamp = 打鍵時の拍位置（transport が止まっているときは null でよい）
      noteOn: function (m, vel, stamp) {
        if (!(vel > 0)) { api.noteOff(m); return; }
        if (S.phase === "practice" && !validNote(m)) return;
        var repeated = !!physicalHeld[m];
        if (validNote(m)) physicalHeld[m] = true;
        held[m]=true;
        emit({ t: "key", m: m, v: vel });
        switch (S.phase) {
          case "title": if (pc(m) === 0) goLearn(); break;           // ド（C）を弾いて開始
          case "learn": learnNote(m); break;
          case "practice": practiceNote(m, repeated); practiceKeys(); break;
          case "challenge":
            if (stamp == null || !clock.run) return;
            chalNote(m, stamp); break;
          // ready / closing / result ではゲームとして扱わない（音は Live 側でそのまま鳴る）
        }
      },
      noteOff: function (m) {
        delete physicalHeld[m];
        delete held[m]; emit({ t: "key", m: m, v: 0 });
        if (S.phase === "practice") {
          if (S.practice.needsRelease && physicalNotes().length === 0) S.practice.needsRelease = false;
          practiceKeys();
        }
        if(S.phase==="learn" && S.learnState==="ask" && lessonPitches(stage.learn[S.learnIdx]).length>1) learnNote(m,true);
      },

      // 時計。Max では約 15ms ごと、ブラウザでは毎フレーム
      tick: function (beat, run, tempo, fromNoteOn) {
        var prevBeat = clock.beat, prevRun = clock.run, prevValid = clock.valid;
        var prevTempo = clock.tempo, now = wall(), elapsed = clock.wall == null ? 0 : now - clock.wall;
        if (tempo > 0) clock.tempo = tempo;
        clock.beat = beat; clock.run = !!run; clock.valid = true; clock.wall = now;
        // 長い描画/スケジューラ待ちでも、実時間に見合う前進は seek と区別する。
        // tempo の変更時刻は transport にないため、前後 tempo の大きい方で上限を取る。
        // 0.5 拍以下の余剰前進はジッタとの識別を保留。OS 時計が逆行した回は前進検査しない。
        var delta = beat - prevBeat;
        var forwardJump = elapsed >= 0 && delta > elapsed * Math.max(prevTempo, clock.tempo) / 60 + 0.5;
        var jumped = prevValid && prevRun && clock.run && (delta < -0.25 || forwardJump);

        if (S.phase === "practice") {
          // The MIDI wrapper synchronizes transport before noteOn. Never let that same
          // physical press both finish an explanation and answer an unseen next question.
          if (!fromNoteOn) tickPractice(now);
          return;
        }

        if (S.phase === "ready") {
          if (clock.run && !prevRun && S.msg) { S.msg = ""; emit({ t: "notice", msg: "" }); }
          if (clock.run) arm();
          return;
        }
        if (S.phase === "challenge") {
          if (!clock.run) { abortChallenge("stop"); return; }
          if (jumped) { abortChallenge("jump"); return; }
          if (pendingChord && now-pendingChord.firstWall > CHORD_SECONDS+1e-9) flushChord();
          for (var i = 0; i < S.notes.length; i++) {
            var n = S.notes[i];
            if (n.done || (pendingChord && pendingChord.n===n)) continue;
            if (secs(beat - (S.startBeat + n.b)) - S.calib > WIN.good + GRACE) expire(n);
          }
          if (beat >= S.startBeat + stage.endBeat - 2) {
            flushChord();
            for (i = 0; i < S.notes.length; i++) if (!S.notes[i].done) expire(S.notes[i]);
            S.closeBeat = beat;
            setPhase("closing");           // ここから先の打鍵はゲームに渡さない（演出を上書きしない）
          }
          return;
        }
        if (S.phase === "closing") {
          if (!clock.run || jumped || beat >= S.closeBeat + 5) finish();
        }
      },

      // 画面のボタンなど
      ui: function (cmd, arg) {
        switch (cmd) {
          case "select":
            if(S.phase!=="title") break;
            for(var si=0;si<STAGES.length;si++) if(STAGES[si].id===arg) {
              stage=STAGES[si]; S.stageId=stage.id; clearInput(); resetStats(); S.notes=[]; S.result=null; activeQuiz=null;
              emit({t:"stage",id:stage.id,title:stage.title,index:si+1,description:stage.description,kind:stage.kind,recommendedTempo:stage.recommendedTempo || 104});
              emit(api.snapshot()); break;
            }
            break;
          case "learn": goLearn(); break;
          case "challenge": case "again": goReady(cmd); break;
          case "menu": clearInput(); S.msg=""; setPhase("title"); break;
          case "next": learnNext(); break;
          case "answer":
            if(S.phase==="learn" && S.learnState==="ask" && stage.learn[S.learnIdx].answerKind==="choice") learnNote(+arg,false);
            break;
          case "names":
            if (arg === "both" || arg === "doremi" || arg === "abc") { S.names = arg; emit({ t: "settings", names: S.names }); }
            break;
          case "hello": emit(api.snapshot()); break;
        }
      },
      setCalib: function (ms) { S.calib = (+ms || 0) / 1000; },

      // ページを開き直したときの全体状態
      snapshot: function () {
        var snap = { t: "snapshot", phase: S.phase, names: S.names, title: stage.title, kind:stage.kind, description:stage.description,
          learnIdx: S.learnIdx, learnState: S.learnState, learnTotal: stage.learn.length, msg: S.msg,
          countBeat: S.countBeat, startBeat: S.startBeat, endBeat: stage.endBeat,
          notes: S.notes.map(function (n) { return [n.i, n.b, n.m, n.done ? (n.grade === "miss" ? "miss" : n.pitchOk ? "ok" : "ng") : "", n.pitches.slice(), n.meta]; }),
          combo: S.combo, score: S.score, result: S.phase === "result" ? S.result : null };
        if (S.phase === "learn") { var L = stage.learn[S.learnIdx]; snap.learn = learningMeta({ m: L.m, pitches:lessonPitches(L), q: L.q, ok: L.ok, hint: L.hint },L); }
        if (S.phase === "practice") { snap.mode = "selfPaced"; snap.practice = practicePayload(); }
        else if (S.phase === "result" && S.result && S.result.mode === "selfPaced") snap.mode = "selfPaced";
        if (activeQuiz && S.phase !== "title" && S.phase !== "learn") snap.quiz = quizInfo();
        return attachStage(snap);
      },
      state: function () { return S; },
      clock: function () { return clock; }
    };
    return api;
  }

  return { create: create, STAGE1: STAGE1, STAGE2: STAGE2, STAGE3: STAGE3, STAGE4: STAGE4, STAGE5: STAGE5, STAGE6: STAGE6, STAGES: STAGES, buildQuiz: buildQuiz, spellingMidi: spellingMidi, practiceExplanation:practiceExplanation, PRACTICE_EXPLAIN_SECONDS:PRACTICE_EXPLAIN_SECONDS, CHORD_SECONDS: CHORD_SECONDS, WIN: WIN, GRACE: GRACE, NAMES: NAMES, nameOf: nameOf, pc: pc };
})();

if (typeof module !== "undefined" && module.exports) module.exports = TQCore;
