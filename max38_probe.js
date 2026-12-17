// Standalone Max 8/9 [js] harness; no MIDI ports, system transport, or song access.
// The unmodified M38 [js tq_device.js] receives transport and note messages.
autowatch = 0;
inlets = 2;
outlets = 2;
include("max38_inputs.js");
var me=this, task=null, idx=-1, mode="load", startMs=0, deadline=0, next=0;
var ready=false, hello=false, logFile="", logs=[], run=null, results=0, failed=false;
function stamp(){return new Date().getTime();}
function stateLabel(s){outlet(1,s);}
function trace(kind,data){logs.push({ms:stamp(),run:run ? run.id : "",kind:kind,data:data});}
function save(){
    var f=new File(logFile,"write","TEXT");
    if(!f.isopen){stateLabel("Cannot write standalone log");error("M38 log open failed: "+logFile+"\n");return false;}
    f.eof=0;
    for(var i=0;i<logs.length;i++){
        var line=JSON.stringify(logs[i]).replace(/[^\x20-\x7e]/g,function(c){return "\\u"+("000"+c.charCodeAt(0).toString(16)).slice(-4);})+"\n";
        for(var k=0;k<line.length;k+=1024)f.writestring(line.substring(k,k+1024));
    }
    f.close();return true;
}
function put(){outlet(0,arrayfromargs(arguments));}
function resetClock(){put("st",0);put("tk",0);put("res",480);put("tp",run?run.bpm:104);put("tick");}
function bang(){
    if(inlet!==0||mode!=="load")return;
    var p=me.patcher.filepath;
    logFile=p.substring(0,p.lastIndexOf("/"))+"/Max38_"+stamp()+".jsonl";
    trace("launch",{product:"M38",version:max.version,os:max.os,scope:"Standalone Max. Synthetic transport and note inputs."});
    mode="idle";put("init");resetClock();save();
}
function start(){
    if(mode!=="idle")return;
    if(!ready||!hello){stateLabel("Wait for stage and model, then press start.");return;}
    trace("start",{});mode="wait";deadline=stamp()+3000;
    stateLabel("Starting in 3 s. Click a blank stage area to unlock audio.");
    save();task=new Task(step,me);task.interval=10;task.repeat();
}
function finish(reason){
    if(task){task.cancel();task=null;}
    mode="done";put("st",0);put("tick");
    trace("finish",{reason:reason,results:results,error:failed});
    stateLabel("Standalone Max | "+reason+" | "+results+" results | close this test window");
    save();
}
function stop(){if(task)finish("stopped");}
function begin(){
    idx++;
    if(idx>=max38Runs.length){finish("completed");return;}
    run=max38Runs[idx];mode="playing";next=0;
    stateLabel("Standalone Max  |  "+(idx+1)+" / 2  |  "+run.id+"  |  "+run.bpm+" BPM  |  synthetic MIDI");
    resetClock();put("ui","menu");put("ui","select",run.stage);
    if(run.mode!=="learn")put("ui","challenge");
    startMs=stamp();trace("transport",{bpm:run.bpm,stage:run.stage});
    put("st",1);put("tk",0);put("tick");
}
function step(){
    if(failed){finish("runtime error");return;}
    var time=stamp();
    if(mode==="wait"){
        if(time>=deadline)begin();
        return;
    }
    if(mode==="result"){
        mode="wait";deadline=time+4200;put("st",0);put("tick");save();
        return;
    }
    if(mode!=="playing")return;
    var elapsed=time-startMs, beat=elapsed*run.bpm/60000;
    if(elapsed>run.timeout){finish("timeout "+run.id);return;}
    // Inputs carry fixture timestamps. Task delivery time is reported separately.
    while(next<run.events.length&&run.events[next][0]<=beat){
        var e=run.events[next++];
        trace("input",{beat:e[0],note:e[1],velocity:e[2],deliveryDelayMs:stamp()-startMs-e[0]*60000/run.bpm});
        put("tk",e[0]*480);put("note",e[1],e[2]);
    }
    put("tk",beat*480);put("tick");
}
function anything(){
    if(inlet!==1)return;
    var a=arrayfromargs(arguments);
    if(messagename==="ev"){
        var event;
        try{event=JSON.parse(a.join(" "));}
        catch(e){trace("error",String(e)+" "+a.join(" ").slice(0,160));failed=true;return;}
        if(event.t==="judge"||event.t==="phase"||event.t==="learnOk"||event.t==="learnWrong"||event.t==="notice")trace("device",event);
        if(event.t==="phase"&&event.phase==="result"){results++;mode="result";}
    }else if(messagename==="web"&&a[0]==="ui"){
        trace("jweb",a);
        if(a[1]==="hello")hello=true;
        if(a[1]==="tempo")ready=(a[2]==="ready");
        if(a[1]==="ack"&&a[2]==="error"){failed=true;stateLabel("jweb error. See log.");}
        if(mode==="idle"&&(a[1]==="hello"||a[1]==="tempo"||failed)){
            if(hello&&ready)stateLabel("Ready. Click empty stage area for sound, then start.");
            save();
        }
    }else if(messagename==="readfile")trace("stage",a);
}

