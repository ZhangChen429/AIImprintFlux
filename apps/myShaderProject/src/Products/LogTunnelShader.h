#pragma once

#include "BaseShaderProduct.h"

class LogTunnelShader : public BaseShaderProduct {
public:
    LogTunnelShader();
    string getName() const override { return "logTunnel"; }
};
