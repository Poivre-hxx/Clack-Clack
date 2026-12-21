#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ServiceManagement/ServiceManagement.h>
#import <WebKit/WebKit.h>

// Dragging needs the original mouse-down event, before WebKit consumes it.
@interface PetPanel : NSPanel
@property(nonatomic, strong) NSMenu *petMenu;
@end

@implementation PetPanel
- (void)sendEvent:(NSEvent *)event {
    BOOL left = event.type == NSEventTypeLeftMouseDown;
    if (event.type == NSEventTypeRightMouseDown || (left && (event.modifierFlags & NSEventModifierFlagControl))) {
        [NSMenu popUpContextMenu:self.petMenu withEvent:event forView:self.contentView];
    } else if (left) {
        [self performWindowDragWithEvent:event];
    } else {
        [super sendEvent:event];
    }
}
@end

@interface DesktopPet : NSObject <NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSMenuDelegate> {
    PetPanel *panel;
    WKWebView *web;
    NSURL *page;
    NSStatusItem *statusItem;
    NSMenuItem *pauseItem, *startupItem;
    NSTimer *timeout;
    BOOL testing, ready, paused, sampled, probing;
    NSPoint pointer;
    NSUInteger buttons;
    uint32_t downs, ups;
    NSTimeInterval lastProbe;
}
@end

@implementation DesktopPet
- (void)applicationDidFinishLaunching:(NSNotification *)note {
    testing = [NSProcessInfo.processInfo.arguments containsObject:@"--smoke-test"];
    panel = [[PetPanel alloc] initWithContentRect:NSMakeRect(0, 0, 496, 279)
        styleMask:NSWindowStyleMaskBorderless | NSWindowStyleMaskNonactivatingPanel
        backing:NSBackingStoreBuffered defer:NO];
    panel.hidesOnDeactivate = NO;
    panel.opaque = NO;
    panel.backgroundColor = NSColor.clearColor;
    panel.hasShadow = NO;
    panel.ignoresMouseEvents = YES;
    panel.level = NSFloatingWindowLevel;
    panel.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces |
        NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorIgnoresCycle;
    [self home:nil];

    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    [config.userContentController addScriptMessageHandler:self name:@"diDi"];
    web = [[WKWebView alloc] initWithFrame:panel.contentView.bounds configuration:config];
    web.navigationDelegate = self;
    web.underPageBackgroundColor = NSColor.clearColor;
    // Also remove the white backing WebKit normally draws behind page content.
    if ([web respondsToSelector:NSSelectorFromString(@"_setDrawsBackground:")])
        [web setValue:@NO forKey:@"drawsBackground"];
    panel.contentView = web;
    page = [NSBundle.mainBundle URLForResource:@"Di~~" withExtension:@"html"];
    if (!page) { [self fail:@"找不到内置页面。"]; return; }
    timeout = [NSTimer scheduledTimerWithTimeInterval:25 repeats:NO block:^(__unused NSTimer *timer) {
        [self fail:@"内置页面加载超时。"];
    }];
    [web loadFileURL:page allowingReadAccessToURL:page];
}

// Keep activity messages confined to the bundled desktop page.
- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action
        decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = action.request.URL;
    BOOL local = url.isFileURL && [url.path isEqual:page.path];
    decisionHandler(local ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)fail:(NSString *)reason {
    [timeout invalidate];
    if (testing) { NSLog(@"%@", reason); exit(1); }
    NSAlert *alert = [NSAlert new];
    alert.messageText = @"无法打开 Di~~";
    alert.informativeText = reason;
    [alert runModal];
    [NSApp terminate:nil];
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)view {
    [self fail:@"桌宠页面已停止运行，请重新打开 Di~~。"];
}

- (void)send:(NSDictionary *)message {
    [web callAsyncJavaScript:@"window.diDiReceive(message)" arguments:@{@"message":message}
        inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (!message.frameInfo.mainFrame || message.webView != web) return;
    if ([message.body isEqual:@"error"]) {
        [self fail:@"桌宠动画加载失败。"];
    } else if ([message.body isEqual:@"ready"] && !ready) {
        ready = YES;
        if (testing) { [self send:@{@"op":@"test"}]; return; }
        [timeout invalidate];
        timeout = nil;
        [self buildMenu];
        [panel orderFrontRegardless];
        [NSTimer scheduledTimerWithTimeInterval:1.0/60 target:self selector:@selector(tick:) userInfo:nil repeats:YES];
    } else if (testing && [message.body isEqual:@"tested"]) {
        exit(0);
    }
}

- (void)home:(id)sender {
    NSRect work = NSScreen.screens.firstObject.visibleFrame;
    [panel setFrameOrigin:NSMakePoint(NSMaxX(work) - NSWidth(panel.frame), NSMinY(work))];
}

- (void)applicationDidChangeScreenParameters:(NSNotification *)note {
    if (panel && !panel.screen) [self home:nil];
}

- (void)resize:(NSMenuItem *)item {
    CGFloat width = item.tag;
    NSRect area = (panel.screen ?: NSScreen.mainScreen).visibleFrame;
    NSRect rect = NSMakeRect(NSMidX(panel.frame)-width/2, NSMinY(panel.frame), width, width*9/16);
    rect.origin.x = MAX(NSMinX(area), MIN(rect.origin.x, NSMaxX(area) - width));
    rect.origin.y = MAX(NSMinY(area), MIN(rect.origin.y, NSMaxY(area) - NSHeight(rect)));
    [panel setFrame:rect display:YES];
    for (NSMenuItem *other in item.menu.itemArray) other.state = other == item;
}

- (void)pause:(id)sender {
    paused = !paused;
    pauseItem.state = paused;
    pauseItem.title = paused ? @"继续同步" : @"暂停同步";
    sampled = NO;
    [self send:@{@"op":@"pause", @"value":@(paused)}];
}

- (void)choose:(NSMenuItem *)item {
    if (paused) [self pause:nil];
    for (NSMenuItem *other in item.menu.itemArray) other.state = other == item;
    [self send:@{@"op":@"choose", @"id":@(item.tag)}];
}

- (void)menuNeedsUpdate:(NSMenu *)menu {
    SMAppServiceStatus state = SMAppService.mainAppService.status;
    startupItem.state = state == SMAppServiceStatusEnabled;
    startupItem.title = state == SMAppServiceStatusRequiresApproval ? @"开机启动（需系统批准）" : @"开机启动";
    sampled = NO;
}

- (void)startup:(id)sender {
    SMAppService *login = SMAppService.mainAppService;
    BOOL enable = login.status != SMAppServiceStatusEnabled;
    if (enable) {
        NSAlert *confirm = [NSAlert new];
        confirm.messageText = @"开启开机启动？";
        confirm.informativeText = @"每次登录当前 Mac 账户时，都会自动打开 Di~~。";
        [confirm addButtonWithTitle:@"开启"];
        [confirm addButtonWithTitle:@"取消"];
        [NSApp activateIgnoringOtherApps:YES];
        if ([confirm runModal] != NSAlertFirstButtonReturn) return;
        if (login.status == SMAppServiceStatusRequiresApproval) {
            [SMAppService openSystemSettingsLoginItems];
            return;
        }
    }
    NSError *error = nil;
    BOOL ok = enable ? [login registerAndReturnError:&error] : [login unregisterAndReturnError:&error];
    if (!ok) {
        NSAlert *alert = [NSAlert new];
        alert.messageText = @"无法更改开机启动设置";
        alert.informativeText = error.localizedDescription ?: @"请将 Di~~ 放入“应用程序”文件夹后重试。";
        [alert runModal];
    } else if (enable && login.status == SMAppServiceStatusRequiresApproval) {
        [SMAppService openSystemSettingsLoginItems];
    }
}

- (NSMenuItem *)add:(NSString *)title to:(NSMenu *)menu action:(SEL)action {
    NSMenuItem *item = [menu addItemWithTitle:title action:action keyEquivalent:@""];
    item.target = self;
    return item;
}

- (void)buildMenu {
    NSMenu *menu = [NSMenu new];
    menu.delegate = self;
    NSMenu *pets = [[NSMenu alloc] initWithTitle:@"切换角色"];
    [self add:pets.title to:menu action:NULL].submenu = pets;
    for (NSString *name in @[@"边牧", @"德牧", @"西高地", @"好运兔", @"博美"]) {
        NSMenuItem *item = [self add:name to:pets action:@selector(choose:)];
        item.tag = pets.numberOfItems - 1;
        item.state = item.tag == 4;
    }
    pauseItem = [self add:@"暂停同步" to:menu action:@selector(pause:)];
    NSMenu *zoom = [[NSMenu alloc] initWithTitle:@"显示大小"];
    [self add:zoom.title to:menu action:NULL].submenu = zoom;
    for (NSNumber *size in @[@352, @496, @640, @800]) {
        NSMenuItem *item = [self add:[NSString stringWithFormat:@"%@ pt",size] to:zoom action:@selector(resize:)];
        item.tag = size.integerValue;
        item.state = item.tag == NSWidth(panel.frame);
    }
    [self add:@"回到右下角" to:menu action:@selector(home:)];
    [menu addItem:NSMenuItem.separatorItem];
    startupItem = [self add:@"开机启动" to:menu action:@selector(startup:)];
    [menu addItemWithTitle:@"退出 Di~~" action:@selector(terminate:) keyEquivalent:@"q"].target = NSApp;
    panel.petMenu = menu;
    statusItem = [NSStatusBar.systemStatusBar statusItemWithLength:NSSquareStatusItemLength];
    NSImage *icon = [NSApp.applicationIconImage copy];
    icon.size = NSMakeSize(20, 20);
    statusItem.button.image = icon;
    statusItem.button.toolTip = @"Di~~";
    statusItem.menu = menu;
}

// Ignore the transparent margins, even when animation is paused. Sample only
// our canvas, never the desktop. Limit stationary probes and WebKit backlog.
- (void)updateHitTest:(NSPoint)point {
    NSRect frame = panel.frame;
    if (!NSPointInRect(point, frame)) {
        panel.ignoresMouseEvents = YES;
        return;
    }
    NSTimeInterval now = NSProcessInfo.processInfo.systemUptime;
    if (probing || (NSEqualPoints(point, pointer) && now - lastProbe < 0.15)) return;
    probing = YES;
    lastProbe = now;
    NSDictionary *coords = @{@"x":@((point.x - NSMinX(frame))/NSWidth(frame)),
                             @"y":@((NSMaxY(frame) - point.y)/NSHeight(frame))};
    [web callAsyncJavaScript:@"return window.diDiHitTest(x,y)" arguments:coords
        inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id hit, NSError *error) {
            self->probing = NO;
            if (NSEqualRects(frame, self->panel.frame) && NSPointInRect(NSEvent.mouseLocation, frame))
                self->panel.ignoresMouseEvents = !error && ![hit boolValue];
        }];
}

- (void)tick:(NSTimer *)timer {
    NSPoint point = NSEvent.mouseLocation;
    [self updateHitTest:point];
    if (paused) { pointer = point; return; }
    // Quartz event counts reveal typing rhythm without identifying any keys.
    uint32_t down = CGEventSourceCounterForEventType(kCGEventSourceStateCombinedSessionState, kCGEventKeyDown);
    uint32_t up = CGEventSourceCounterForEventType(kCGEventSourceStateCombinedSessionState, kCGEventKeyUp);
    NSUInteger held = NSEvent.pressedMouseButtons;
    if (sampled) {
        if (down != downs) {
            [self send:@{@"op":@"key"}];
        } else if (!NSEqualPoints(point, pointer) || held != buttons) {
            for (NSScreen *screen in NSScreen.screens) {
                NSRect frame = screen.frame;
                if (!NSPointInRect(point, frame)) continue;
                double x = 2*(point.x - NSMinX(frame))/NSWidth(frame) - 1;
                double y = 1 - 2*(point.y - NSMinY(frame))/NSHeight(frame);
                [self send:@{@"op":@"move", @"x":@(x), @"y":@(y), @"down":@((held & ~buttons) != 0)}];
                break;
            }
        } else if (up != ups) {
            [self send:@{@"op":@"release"}];
        }
    }
    sampled = YES;
    pointer = point;
    buttons = held;
    downs = down;
    ups = up;
}
@end

int main(void) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        // NSApplication's delegate property is weak.
        __attribute__((objc_precise_lifetime)) DesktopPet *pet = [DesktopPet new];
        app.delegate = pet;
        [app run];
    }
    return 0;
}
