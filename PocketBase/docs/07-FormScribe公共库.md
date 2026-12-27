# 公共库与 UE 边界

[前端构建说明](../frontend/ThirdParty/README.md)记录了独立 thirdparty 工作树的检出和联接方式。FormCroe 保留现有拼写，联接不跟踪。两个 C++ 绑定分别生成聊天及标签的 WASM，提交前运行 npm.cmd run test:wasm。

UE 的 Plugins/FluxChat 独立维护 Slate 和 RmlUi 的二维覆盖层。Web 端继续使用 DOM 和 Deep Chat。两个宿主共享 ChatController 源码，窗口状态和历史没有跨进程同步。RmlUiUnreal 属于 UE 集成依赖，采用非商业许可，本仓库不包含该实现或 V8 二进制文件。
