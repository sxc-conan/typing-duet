#import <Cocoa/Cocoa.h>
#import <CoreAudio/CoreAudio.h>
#import <WebKit/WebKit.h>
#import <Carbon/Carbon.h>
#import <ApplicationServices/ApplicationServices.h>
#import <QuartzCore/QuartzCore.h>

static NSString *const hostBundle=@"com.openai.codex";

static id field(AXUIElementRef el,NSString *attr){
    if(!el)return nil;
    CFTypeRef v=NULL;
    if(AXUIElementCopyAttributeValue(el,(__bridge CFStringRef)attr,&v)!=kAXErrorSuccess)return nil;
    return CFBridgingRelease(v);
}
static BOOL isComposer(AXUIElementRef f){
    if (!f || ![field(f,@"AXRole") isEqual:@"AXTextArea"])return NO;
    NSArray *cl=field(f,@"AXDOMClassList");
    return [cl isKindOfClass:NSArray.class] && [cl containsObject:@"ProseMirror"] && [field(f,@"AXFocused")boolValue];
}
static NSString* tailGlyph(AXUIElementRef f,CFIndex first){
    // Ask only for the current insertion. Nothing preceding the edit is read.
    id original=field(f,@"AXSelectedTextRange"); AXValueRef r=(__bridge AXValueRef)original;
    CFRange sel;
    if(!r||AXValueGetType(r)!=kAXValueCFRangeType||!AXValueGetValue(r,kAXValueCFRangeType,&sel)||sel.length||sel.location<=first||first<0)return nil;
    CFIndex len=MIN((CFIndex)6,sel.location-first);
    CFRange range=CFRangeMake(sel.location-len,len);
    AXValueRef value=AXValueCreate(kAXValueCFRangeType,&range);
    CFTypeRef result=NULL;
    AXError rc=AXUIElementCopyParameterizedAttributeValue(f,kAXStringForRangeParameterizedAttribute,value,&result);
    CFRelease(value);
    if(rc!=kAXErrorSuccess||!result)return nil;
    NSString* part=CFBridgingRelease(result);
    if(![part isKindOfClass:NSString.class])return nil;
    NSMutableString* glyph=[NSMutableString new];
    for(NSUInteger i=0;i<part.length;i++){
        unichar c=[part characterAtIndex:i];
        if(c>=0x3400&&c<=0x9fff)[glyph appendFormat:@"%C",c];
    }
    return glyph.length?glyph:nil;
}
static NSInteger caret(AXUIElementRef f){
    id current=field(f,@"AXSelectedTextRange");
    CFRange r;
    if(current&&AXValueGetValue((__bridge AXValueRef)current,kAXValueCFRangeType,&r))return r.location;
    return -1;
}
static NSArray *ending(NSString *s){
    NSMutableArray *out=[NSMutableArray new];
    if([s isKindOfClass:NSString.class]){
        for(NSUInteger ix=s.length;ix>0&&out.count<4;ix--){
            unichar ch=[s characterAtIndex:ix-1];
            if((ch>=0x3400&&ch<=0x9fff)||(ch>='a'&&ch<='z')||(ch>='A'&&ch<='Z'))[out addObject:@(1+ch%7)];
        }
    }
    if(!out.count)[out addObjectsFromArray:@[@5,@3]];
    [out addObject:@2];
    return out;
}
static NSString *safeJSON(id obj){
    NSData*d=[NSJSONSerialization dataWithJSONObject:obj options:NSJSONWritingFragmentsAllowed error:NULL];
    return [[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding]?:@"null";
}
@interface Rain : NSObject <NSApplicationDelegate, WKScriptMessageHandler, NSWindowDelegate, WKNavigationDelegate>
@property NSPanel *win;
@property WKWebView *view;
@property id activity;
@property id notes;
@property id appAX;
@property NSFileHandle *source;
@property NSMutableData *remaining;
@property pid_t hostPid;
@property BOOL live,small,ready,progressSent,sim,trust,textFocus,verifiedInput,useTone;
@property NSString*status;
@property NSString*lastFinal;
@property NSInteger pos,start;
@property int ticket;
@property double lastHit,lastPoll,lastAX;
@property NSTimer*timer;
@property BOOL shuttingDown;
@property AudioDeviceID lastOutput;
@property Float64 lastRate;
@property double lastAudioCheck;
@end
@implementation Rain
-(void)send:(NSString*)name info:(id)v{
    if(!_ready)return;
    NSString*call=[NSString stringWithFormat:@"window.macEvent('%@',%@)",name,safeJSON(v?:NSNull.null)];
    [_view evaluateJavaScript:call completionHandler:nil];
}
// Read the default output only. No microphone, recording or volume changes.
-(void)checkRoute:(BOOL)force{
    if(_shuttingDown||_sim)return;
    AudioDeviceID dev=kAudioObjectUnknown;
    AudioObjectPropertyAddress address={kAudioHardwarePropertyDefaultOutputDevice,kAudioObjectPropertyScopeGlobal,0};
    UInt32 size=sizeof(dev);
    if(AudioObjectGetPropertyData(kAudioObjectSystemObject,&address,0,NULL,&size,&dev)!=noErr)dev=kAudioObjectUnknown;
    Float64 rate=0;
    if(dev!=kAudioObjectUnknown){
        address.mSelector=kAudioDevicePropertyNominalSampleRate;size=sizeof(rate);
        if(AudioObjectGetPropertyData(dev,&address,0,NULL,&size,&rate)!=noErr)rate=0;
    }
    BOOL change=_lastOutput!=dev||(_lastRate>0&&rate>0&&_lastRate!=rate);
    _lastOutput=dev;_lastRate=rate;
    if(_ready&&(force||change))[self send:@"route" info:force?@"wake":@"output"];
}
-(void)systemAwake:(NSNotification*)note{
    [self checkRoute:YES];
}
-(void)checkSound{
    if(![NSProcessInfo.processInfo.arguments containsObject:@"--verify"])return;
    [_view evaluateJavaScript:@"[ac.state,live,paused,document.hidden,innerWidth,innerHeight]" completionHandler:^(id val,NSError*err){NSLog(@"audio-state %@",val?:err);}];
}
-(void)badge:(NSString*)s{
    if([_status isEqual:s])return;
    if([NSProcessInfo.processInfo.arguments containsObject:@"--verify"])NSLog(@"mode %@",s);
    _status=s; [self send:@"status" info:s];
}
-(void)changeSize:(BOOL)small first:(BOOL)first{
    _small=small;
    NSRect scr=(_win.screen?:NSScreen.mainScreen).visibleFrame;
    CGFloat w=small?414:MIN(1080,scr.size.width-50),h=small?308:MIN(786,scr.size.height-50);
    NSRect box=[_win frameRectForContentRect:NSMakeRect(0,0,w,h)];
    box.origin.x=small?NSMaxX(scr)-box.size.width-16:NSMidX(scr)-box.size.width*.5;
    box.origin.y=small?NSMaxY(scr)-box.size.height-20:NSMidY(scr)-box.size.height*.5;
    _win.level=small?NSFloatingWindowLevel:NSNormalWindowLevel;
    _win.title=small?@"大弦小弦 · Typing Duet":@"大弦小弦";
    [_win setFrame:box display:YES animate:!first];
    [self send:@"compact" info:@(small)];
    if(!first&&!small){[NSApp activateIgnoringOtherApps:YES];[_win makeKeyAndOrderFront:nil];}
}
-(void)applicationDidFinishLaunching:(NSNotification *)note{
    _sim=[NSProcessInfo.processInfo.arguments containsObject:@"--self-test"];
    // Choosing a session is explicit and temporary. Do not enumerate, remember or copy logs.
    if(!_sim){
        [NSApp activateIgnoringOtherApps:YES];
        NSOpenPanel *panel=[NSOpenPanel openPanel];
        panel.title=@"大弦小弦 · 选一个本地 Codex 会话";
        panel.message=@"请选择 rollout-… .jsonl。只在本机处理选中会话的新消息。允许辅助功能后，前台 Codex 各会话输入框的按键都会发声，刚上屏的汉字会短暂显示。可随时暂停，关闭小窗即退出。";
        panel.prompt=@"接入合奏";
        panel.canChooseDirectories=NO;panel.allowsMultipleSelection=NO;
        panel.canCreateDirectories=NO;
        panel.directoryURL=[NSURL fileURLWithPath:[@"~/.codex/sessions" stringByExpandingTildeInPath] isDirectory:YES];
        if([panel runModal]!=NSModalResponseOK){[NSApp terminate:nil];return;}
        NSURL *file=[panel.URL URLByResolvingSymlinksInPath];
        NSNumber *regular=nil;
        [file getResourceValue:&regular forKey:NSURLIsRegularFileKey error:NULL];
        if(file.isFileURL&&regular.boolValue&&[file.lastPathComponent hasPrefix:@"rollout-"]&&[file.pathExtension isEqual:@"jsonl"]){
            _source=[NSFileHandle fileHandleForReadingFromURL:file error:NULL];
        }
        if(!_source){
            NSAlert *alert=[NSAlert new];alert.messageText=@"请选择可读取的 rollout-… .jsonl 会话文件。";
            [alert runModal];[NSApp terminate:nil];return;
        }
    }
    _activity=[NSProcessInfo.processInfo beginActivityWithOptions:NSActivityUserInitiatedAllowingIdleSystemSleep reason:@"为打字即时奏响音符"];
    NSMenu *bar=[NSMenu new]; NSMenuItem *item=[NSMenuItem new];[bar addItem:item];NSMenu *menu=[[NSMenu alloc]initWithTitle:@"大弦小弦"];[menu addItemWithTitle:@"退出大弦小弦" action:@selector(terminate:) keyEquivalent:@"q"];item.submenu=menu;NSApp.mainMenu=bar;
    _win=[[NSPanel alloc]initWithContentRect:NSMakeRect(0,0,414,308) styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable backing:NSBackingStoreBuffered defer:NO];
    _win.hidesOnDeactivate=NO;
    _win.floatingPanel=YES;_win.delegate=self;
    _win.collectionBehavior=NSWindowCollectionBehaviorCanJoinAllSpaces|NSWindowCollectionBehaviorFullScreenAuxiliary;
    _win.releasedWhenClosed=NO;
    _win.appearance=[NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
    _win.backgroundColor=[NSColor colorWithRed:8./255 green:29./255 blue:39./255 alpha:1.0];
    WKWebViewConfiguration*cfg=[WKWebViewConfiguration new];
    cfg.websiteDataStore=WKWebsiteDataStore.nonPersistentDataStore;
    cfg.mediaTypesRequiringUserActionForPlayback=WKAudiovisualMediaTypeNone;
    cfg.preferences.javaScriptCanOpenWindowsAutomatically=NO;
    [cfg.userContentController addScriptMessageHandler:self name:@"rain"];
    _view=[[WKWebView alloc]initWithFrame:NSMakeRect(0,0,414,308) configuration:cfg];
    _view.navigationDelegate=self;
    _win.contentView=_view;
    [_view setValue:@NO forKey:@"drawsBackground"];
    [self changeSize:YES first:YES];
    NSURL *page=[NSBundle.mainBundle URLForResource:@"instrument" withExtension:@"html"];
    [_view loadFileURL:page allowingReadAccessToURL:page];
    if(!_sim)[_win orderFrontRegardless];
    _pos=-1;_start=-1;
    if(!_sim){
        [self checkRoute:NO];
        [NSWorkspace.sharedWorkspace.notificationCenter addObserver:self selector:@selector(systemAwake:) name:NSWorkspaceDidWakeNotification object:nil];
        [_source seekToEndOfFile];_remaining=[NSMutableData data];_useTone=YES;_progressSent=NO;
        [NSWorkspace.sharedWorkspace.notificationCenter addObserver:self selector:@selector(frontChanged:) name:NSWorkspaceDidActivateApplicationNotification object:nil];
    }
}
-(void)webView:(WKWebView*)view decidePolicyForNavigationAction:(WKNavigationAction*)action decisionHandler:(void (^)(WKNavigationActionPolicy))handler{
    handler(action.request.URL.isFileURL ? WKNavigationActionPolicyAllow:WKNavigationActionPolicyCancel);
}
-(BOOL)front{
    if(!_live||!_source||_sim||IsSecureEventInputEnabled())return NO;
    NSRunningApplication *a=NSWorkspace.sharedWorkspace.frontmostApplication;
    return [a.bundleIdentifier isEqualToString:hostBundle];
}
-(id)focused{
    if(!self.front||!_trust)return nil;
    pid_t pid=NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier;
    if(!_appAX||_hostPid!=pid){
        AXUIElementRef a=AXUIElementCreateApplication(pid);_hostPid=pid;_appAX=CFBridgingRelease(a);
        AXUIElementSetMessagingTimeout(a,.041);
    }
    id f=field((__bridge AXUIElementRef)_appAX,@"AXFocusedUIElement");
    return isComposer((__bridge AXUIElementRef)f)?f:nil;
}
-(void)stopKeys{
    if(_notes){[NSEvent removeMonitor:_notes];_notes=nil;}
    _pos=-1;_start=-1;_textFocus=NO;_ticket++;_appAX=nil;
}
-(void)frontChanged:(NSNotification*)n{
    [self stopKeys];_lastAX=0;
    if(_live)[self poll];
}
-(void)refreshGlyph:(int)ticket{
    if(ticket!=_ticket||!_live||!_notes||!self.front)return;
    id composer=[self focused];if(!composer)return;
    AXUIElementRef f=(__bridge AXUIElementRef)composer;
    NSInteger loc=caret(f);if(loc<0)return;
    if(loc>_start&&_start>=0){
        NSString*c=tailGlyph(f,_start);
        if(c.length){[self send:@"glyph" info:c];_start=loc;_ticket++;}
    }
    _pos=loc;
}
-(void)instrumentKey:(NSEvent*)e{
    if(!self.front||!_textFocus||e.isARepeat)return;
    if((e.modifierFlags & (NSEventModifierFlagControl|NSEventModifierFlagCommand|NSEventModifierFlagOption))!=0){_start=-1;_pos=-1;_ticket++;return;}
    // Map a physical position directly to a string and pitch. No text buffer, no saved key sequence.
    static const signed char pitches[]={1,2,3,4,6,5,0,1,2,3,-1,4,5,3,5,6,8,7,0,1,2,3,5,4,7,8,6,6,7,9,-1,7,6,-1,7,9,-1,5,5,-1,4,-1,-1,-1,-1,2,5,-1,-1,-1,-1,-1};
    unsigned code=e.keyCode;
    int pitch=code<sizeof(pitches)?pitches[code]:-1;
    int kind=code==51?1:(code==49||code==43||code==47||code==41||code==44?2:0);
    if(pitch<0&&kind==0){if(code==36||code==76||code>100){_start=-1;_pos=-1;_ticket++;}return;}
    id composer=[self focused];if(!composer)return;
    if(kind)pitch=2;
    if(!_verifiedInput&&[NSProcessInfo.processInfo.arguments containsObject:@"--verify"]){_verifiedInput=YES;NSLog(@"input arrived");}
    [self send:@"key" info:@{@"p":@(pitch),@"x":@(.115+.084*pitch),@"kind":@(kind),@"ts":@(e.timestamp)}];
    const double time=CACurrentMediaTime();
    if(_start<0||time-_lastHit>1.6)_start=_pos;
    _lastHit=time;
    if(kind==1){_start=-1;_ticket++;return;}
    int token=++_ticket;
    for(NSNumber *ms in (kind==2?@[@40,@142,@270]:@[@58,@192])){
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)ms.intValue*NSEC_PER_MSEC),dispatch_get_main_queue(),^{[self refreshGlyph:token];});
    }
}
-(void)installIfNeeded{
    if(_notes||!_live||!_textFocus||!self.front)return;
    __weak Rain *weak=self;
    _notes=[NSEvent addGlobalMonitorForEventsMatchingMask:NSEventMaskKeyDown handler:^(NSEvent *e){[weak instrumentKey:e];}];
}
-(void)observeFrame:(NSData*)bytes{
    if(bytes.length<20)return;
    NSUInteger n=MIN(480,bytes.length);
    const char*head=bytes.bytes;
    if(!strnstr(head,"\"response_item\"",n)||!strnstr(head,"\"message\"",n))return;
    if(!strnstr(head,"\"user\"",n)&&!strnstr(head,"\"assistant\"",n))return;
    NSDictionary*obj=[NSJSONSerialization JSONObjectWithData:bytes options:0 error:NULL];
    if(![obj isKindOfClass:NSDictionary.class]||![obj[@"type"] isEqual:@"response_item"])return;
    NSDictionary *p=obj[@"payload"];
    if(![p isKindOfClass:NSDictionary.class]||![p[@"type"] isEqual:@"message"])return;
    BOOL user=[p[@"role"]isEqual:@"user"];
    BOOL final=[p[@"phase"]isEqual:@"final_answer"];
    if(!user&&(![p[@"role"]isEqual:@"assistant"]||(!final&&(![p[@"phase"]isEqual:@"commentary"]||_progressSent))))return;
    NSString *text=@"";
    if([p[@"content"]isKindOfClass:NSArray.class]){
        for(NSDictionary*part in p[@"content"]){
            if(![part isKindOfClass:NSDictionary.class]||![part[@"type"]isEqual:(user?@"input_text":@"output_text")])continue;
            NSString *v=part[@"text"];
            if(![v isKindOfClass:NSString.class]||!v.length||[v hasPrefix:@"::"])continue;
            if(user&&([v hasPrefix:@"# AGENTS.md"]||[v hasPrefix:@"<environment_context>"]||[v hasPrefix:@"<send_user_message_question_reply>"]))continue;
            text=v;if(!user)break;
        }
    }
    if(user){
        _progressSent=NO;_start=-1;_pos=-1;_ticket++;
        [self send:@"sent" info:_useTone?[text substringFromIndex:(text.length>240?text.length-240:0)]:@""];
        return;
    }
    if(!text.length)return;
    if(final){
        NSString *ident=[p[@"id"]isKindOfClass:NSString.class]?p[@"id"]:nil;
        if(ident.length&&[ident isEqual:_lastFinal])return;
        if(ident.length)_lastFinal=ident;
    }
    _progressSent=YES;
    // A brief progress sound does not consume the final answer. Never pass hidden work or tools.
    NSString *phase=final?@"answer":@"progress";
    if([NSProcessInfo.processInfo.arguments containsObject:@"--verify"])NSLog(@"received %@",phase);
    NSString *lead=_useTone?[text substringToIndex:MIN(text.length,(NSUInteger)240)]:@"";
    [self send:phase info:@{@"notes":ending(text),@"lead":lead}];
}
-(void)tail{
    if(!_source)return;
    @try{
        NSData *delta=[_source readDataOfLength:1024*1024];if(!delta.length)return;
        [_remaining appendData:delta];
        NSUInteger done=0;
        const unsigned char*b=_remaining.bytes;
        for(NSUInteger j=0;j<_remaining.length;j++){
            if(b[j]!=10)continue;
            if(j>done&&j-done<1024*512)[self observeFrame:[_remaining subdataWithRange:NSMakeRange(done,j-done)]];
            done=j+1;
        }
        if(done)[_remaining replaceBytesInRange:NSMakeRange(0,done) withBytes:NULL length:0];
        if(_remaining.length>1048576)_remaining.length=0;
    } @catch(NSException *e){[_source closeFile];_source=nil;[self badge:@"会话已断开"];}
}
-(void)poll{
    if(_sim||_shuttingDown)return;
    double t=CACurrentMediaTime();
    if(t-_lastAudioCheck>1.0){[self checkRoute:NO];_lastAudioCheck=t;}
    if(!_live)return;
    if(t-_lastPoll>.09){[self tail];_lastPoll=t;}
    if(t-_lastAX<.11)return;
    _lastAX=t;
    BOOL hadAccess=_trust; _trust=AXIsProcessTrusted();
    if(hadAccess!=_trust)[self send:@"permission" info:@(!_trust)];
    if(!self.front){
        if(_notes)[self stopKeys];
        [self badge:_source?@"回到本对话打字":@"未连接到会话"];return;
    }
    if(!_trust||!_source){
        if(_notes)[self stopKeys];
        [self badge:!_source?@"未找到当前会话":@"需辅助功能权限 · 展开查看"];return;
    }
    id f=[self focused];
    if(f){
        NSInteger pos=caret((__bridge AXUIElementRef)f);
        if(!_textFocus||t-_lastHit>.72){_pos=pos;if(t-_lastHit>1.6)_start=pos;}
        _textFocus=YES;[self installIfNeeded];
        [self badge:_notes?@"已连接":@"按键不可用"];
    }else{
        if(_notes)[self stopKeys];
        [self badge:@"点进对话输入框"];
    }
}
-(void)enable:(BOOL)enabled{
    if(_shuttingDown)return;
    _live=enabled;[self stopKeys];_lastAX=0;
    if(!_live)_progressSent=NO;
    [_source seekToEndOfFile];_remaining.length=0;
    if(_live)[self poll];
}
-(void)userContentController:(WKUserContentController*)controller didReceiveScriptMessage:(WKScriptMessage*)msg{
    if(!msg.frameInfo.isMainFrame||![msg.body isKindOfClass:NSDictionary.class])return;
    NSString *a=msg.body[@"a"];id value=msg.body[@"p"];
    if([a isEqual:@"ready"]){
        _ready=YES;
        [self send:@"compact" info:@(_small)];
        if(_sim){_useTone=YES;[self checkOffline];return;}
        [self enable:YES];
        if(!_trust)[self send:@"permission" info:@YES];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC),dispatch_get_main_queue(),^{[self checkSound];});

        if(!_timer)_timer=[NSTimer scheduledTimerWithTimeInterval:.066 repeats:YES block:^(NSTimer *t){[self poll];}];
        [self send:@"audio" info:@1];
    }else if([a isEqual:@"settings"]){
        [[NSWorkspace sharedWorkspace]openURL:[NSURL URLWithString:@"x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"]];
    }else if([a isEqual:@"compact"]){[self changeSize:[value boolValue] first:NO];}
    else if([a isEqual:@"enabled"]){[self enable:[value boolValue]];}
    else if([a isEqual:@"reset"]){_progressSent=NO;_ticket++;_start=-1;}
    else if([a isEqual:@"tone"])_useTone=[value boolValue];
    else if([a isEqual:@"outputReady"]&&[NSProcessInfo.processInfo.arguments containsObject:@"--verify"]){
        NSLog(@"audio refreshed");
    }
    else if([a isEqual:@"theme"]&&[NSProcessInfo.processInfo.arguments containsObject:@"--verify"]&&[value isKindOfClass:NSNumber.class]){
        NSLog(@"reply accompaniment notes %d",[value intValue]);
    }
    else if([a isEqual:@"level"]&&[NSProcessInfo.processInfo.arguments containsObject:@"--verify"]&&[value isKindOfClass:NSDictionary.class]){
        NSLog(@"reply-audio type=%@ bus=%.4f out=%.4f ready=%d",value[@"phase"],[value[@"bus"]doubleValue],[value[@"out"]doubleValue],[value[@"ok"]boolValue]);
    }
}
-(BOOL)applicationShouldHandleReopen:(NSApplication*)app hasVisibleWindows:(BOOL)flag{[_win orderFrontRegardless];return YES;}
// Our main window is a panel. A temporary system window may be counted as the last regular window.
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)app{return NO;}
-(void)windowWillClose:(NSNotification*)n{
    if(n.object!=_win||_shuttingDown)return;
    _live=NO;[self stopKeys];
    [NSApp terminate:nil];
}
-(void)windowDidMiniaturize:(NSNotification*)n{[_view evaluateJavaScript:@"if(live)halt(true)" completionHandler:nil];}
-(void)applicationWillTerminate:(NSNotification*)n{
    _shuttingDown=YES;_live=NO;_ready=NO;
    _win.delegate=nil;[self stopKeys];[_timer invalidate];_timer=nil;
    [_source closeAndReturnError:NULL];_source=nil;
    if(_activity)[NSProcessInfo.processInfo endActivity:_activity];
    [NSWorkspace.sharedWorkspace.notificationCenter removeObserver:self];
}
-(void)checkOffline{
    // Close a disposable regular window while keeping the instrument panel alive, then emulate output change.
    NSWindow *helper=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,40,40) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
    helper.releasedWhenClosed=NO;[helper close];
    [self windowWillClose:[NSNotification notificationWithName:NSWindowWillCloseNotification object:helper]];
    [_view evaluateJavaScript:@"window.rainOffline=true;window.startAudio=ac;macEvent('route','wake');wake();inst.testSilence();ac!==window.startAudio" completionHandler:^(id v,NSError*err){
       NSLog(@"panel alive + refreshed=%@",v?:err);
    }];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,380*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
        NSLog(@"test ready trust=%d other foreground gate=%d",AXIsProcessTrusted(),self.front);
        [self.view evaluateJavaScript:@"[nativeMac,live,ac.state,document.body.scrollWidth,innerWidth,innerHeight,document.body.scrollHeight]" completionHandler:^(id v,NSError*e){NSLog(@"first %@",v?:e);}];
        [self.view evaluateJavaScript:@"window.eventCount=0;const macSave=window.macEvent;window.macEvent=(s,v)=>{if(s==='answer')window.eventCount++;macSave(s,v)}" completionHandler:nil];
        for(NSNumber* t in @[@.02,@.41,@.62,@.78,@.87,@.96,@1.05,@1.12]){
            [self send:@"key" info:@{@"x":@(.13+t.doubleValue*.63),@"p":@((int)(t.doubleValue*9)%9+1),@"ts":@(t.doubleValue+6),@"kind":@0}];
        }
        [self send:@"glyph" info:@"急雨"];
        NSDictionary *ask=@{@"type":@"response_item",@"payload":@{@"type":@"message",@"role":@"user",@"content":@[@{@"type":@"input_text",@"text":@"我现在来不及了，快帮我看看！"}]}};
        NSDictionary *resp=@{@"type":@"response_item",@"payload":@{@"type":@"message",@"role":@"assistant",@"phase":@"final_answer",@"id":@"test-one",@"content":@[@{@"type":@"output_text",@"text":@"这是短短的回应"}]}};
        [self observeFrame:[safeJSON(ask) dataUsingEncoding:NSUTF8StringEncoding]];
        NSDictionary *status=@{@"type":@"response_item",@"payload":@{@"type":@"message",@"role":@"assistant",@"phase":@"commentary",@"content":@[@{@"type":@"output_text",@"text":@"这就检查。"}]}};
        for(int j=0;j<2;j++)[self observeFrame:[safeJSON(status) dataUsingEncoding:NSUTF8StringEncoding]];
        [self send:@"key" info:@{@"x":@.31,@"p":@4,@"ts":@8.05,@"kind":@0}];
        for(int i=0;i<2;i++)[self observeFrame:[safeJSON(resp) dataUsingEncoding:NSUTF8StringEncoding]];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,1260*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
            [self.view evaluateJavaScript:@"advance(now()+3.8);show(now()+3.8);[window.eventCount,ac.state,waiting,frozen.length,matched,tailN,!!replayData,ask.length,lastAnswer.length,answerMood,activeTheme.length,document.querySelector('#lead').value]" completionHandler:^(id v,NSError*e){NSLog(@"then %@",v?:e);}];
            [self.view takeSnapshotWithConfiguration:nil completionHandler:^(NSImage*im,NSError*err){
                if(im){NSBitmapImageRep *bitmap=[[NSBitmapImageRep alloc]initWithData:im.TIFFRepresentation];[[bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}]writeToFile:@"mini.png" atomically:YES];}
                [self.view evaluateJavaScript:@"halt(true);macEvent('key',{p:5,x:.3,ts:10,kind:0});[ask.length,paused,!!coda.length]" completionHandler:^(id v,NSError*e){NSLog(@"paused %@",v?:e);[self.win close];}];
            }];
        });
    });
}
@end
int main(int argc,const char**argv){@autoreleasepool{
    NSApplication*app=NSApplication.sharedApplication;
    __attribute__((objc_precise_lifetime)) Rain *rain=[Rain new];app.delegate=rain;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app run];(void)rain;
}return 0;}
