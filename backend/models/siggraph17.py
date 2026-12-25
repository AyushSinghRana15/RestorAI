"""User-guided colourisation network (Zhang et al., SIGGRAPH 2017).

Adapted from https://github.com/richzhang/colorization
Copyright (c) 2016, Richard Zhang, Phillip Isola, Alexei A. Efros. BSD 2-Clause licence.

Input:  lightness L (0..100), optional colour hints ab (-110..110) and a 0/1 hint mask.
Output: predicted ab channels.
"""
import torch
from torch import nn


def _block(channels, norm, dilation=1, lead_relu=False):
    layers = [nn.ReLU()] if lead_relu else []
    for c_in, c_out in channels:
        layers += [nn.Conv2d(c_in, c_out, 3, padding=dilation, dilation=dilation), nn.ReLU()]
    return nn.Sequential(*layers, nn.BatchNorm2d(norm))


class Siggraph17(nn.Module):
    def __init__(self):
        super().__init__()
        self.model1 = _block([(4, 64), (64, 64)], 64)
        self.model2 = _block([(64, 128), (128, 128)], 128)
        self.model3 = _block([(128, 256), (256, 256), (256, 256)], 256)
        self.model4 = _block([(256, 512), (512, 512), (512, 512)], 512)
        self.model5 = _block([(512, 512)] * 3, 512, dilation=2)
        self.model6 = _block([(512, 512)] * 3, 512, dilation=2)
        self.model7 = _block([(512, 512)] * 3, 512)
        self.model8up = nn.Sequential(nn.ConvTranspose2d(512, 256, 4, stride=2, padding=1))
        self.model3short8 = nn.Sequential(nn.Conv2d(256, 256, 3, padding=1))
        self.model8 = _block([(256, 256), (256, 256)], 256, lead_relu=True)
        self.model9up = nn.Sequential(nn.ConvTranspose2d(256, 128, 4, stride=2, padding=1))
        self.model2short9 = nn.Sequential(nn.Conv2d(128, 128, 3, padding=1))
        self.model9 = _block([(128, 128)], 128, lead_relu=True)
        self.model10up = nn.Sequential(nn.ConvTranspose2d(128, 128, 4, stride=2, padding=1))
        self.model1short10 = nn.Sequential(nn.Conv2d(64, 128, 3, padding=1))
        self.model10 = nn.Sequential(nn.ReLU(), nn.Conv2d(128, 128, 3, padding=1), nn.LeakyReLU(0.2))
        self.model_class = nn.Sequential(nn.Conv2d(256, 529, 1))  # in the weights file, unused here
        self.model_out = nn.Sequential(nn.Conv2d(128, 2, 1), nn.Tanh())

    def forward(self, light, hints, hint_mask):
        x = torch.cat(((light - 50) / 100, hints / 110, hint_mask), dim=1)
        c1 = self.model1(x)
        c2 = self.model2(c1[:, :, ::2, ::2])
        c3 = self.model3(c2[:, :, ::2, ::2])
        c4 = self.model4(c3[:, :, ::2, ::2])
        c7 = self.model7(self.model6(self.model5(c4)))
        c8 = self.model8(self.model8up(c7) + self.model3short8(c3))
        c9 = self.model9(self.model9up(c8) + self.model2short9(c2))
        c10 = self.model10(self.model10up(c9) + self.model1short10(c1))
        return self.model_out(c10) * 110
