"""The network that finds scratches and cracks in old photos.

Adapted from Microsoft's Bringing Old Photos Back to Life (MIT licence)
https://github.com/microsoft/Bringing-Old-Photos-Back-to-Life
Layer names match the published weights, so do not rename them.
"""
import torch
import torch.nn as nn
import torch.nn.functional as F


def _conv(inside, outside, size=3):
    return [nn.ReflectionPad2d(size // 2), nn.Conv2d(inside, outside, size)]


def _block(inside, outside):
    layers = []
    for source in (inside, outside):
        layers += [*_conv(source, outside), nn.BatchNorm2d(outside), nn.LeakyReLU(0.2, True)]
    return nn.Sequential(*layers)


class _Named(nn.Module):
    """Wraps a block so its weights are found under `.block`."""

    def __init__(self, inside, outside):
        super().__init__()
        self.block = _block(inside, outside)

    def forward(self, x):
        return self.block(x)


class _Shrink(nn.Module):
    """Halve the size with a small blur first, so thin lines do not flicker in and out."""

    def __init__(self, channels):
        super().__init__()
        kernel = torch.tensor([1.0, 2.0, 1.0])
        kernel = kernel[:, None] * kernel[None]
        self.register_buffer("filt", (kernel / kernel.sum())[None, None].repeat(channels, 1, 1, 1))

    def forward(self, x):
        return F.conv2d(F.pad(x, (1, 1, 1, 1), mode="reflect"), self.filt, stride=2, groups=x.shape[1])


class _Up(nn.Module):
    def __init__(self, inside, outside):
        super().__init__()
        self.up = nn.Sequential(nn.Upsample(mode="bilinear", scale_factor=2, align_corners=False),
                                *_conv(inside, outside))
        self.conv_block = _Named(inside, outside)

    def forward(self, x, bridge):
        return self.conv_block(torch.cat([self.up(x), bridge], 1))


class ScratchUNet(nn.Module):
    """Grey image in (-1..1, sides divisible by 16), scratch score out (apply a sigmoid)."""

    def __init__(self, depth=4, width=64):
        super().__init__()
        sizes = [width * 2**i for i in range(depth + 1)]
        self.first = nn.Sequential(*_conv(1, width, 7), nn.LeakyReLU(0.2, True))
        self.down_sample = nn.ModuleList(
            nn.Sequential(*_conv(c, c), nn.BatchNorm2d(c), nn.LeakyReLU(0.2, True), _Shrink(c)) for c in sizes[:-1])
        self.down_path = nn.ModuleList(_Named(a, b) for a, b in zip(sizes, sizes[1:]))
        self.up_path = nn.ModuleList(_Up(b, a) for a, b in reversed(list(zip(sizes, sizes[1:]))))
        self.last = nn.Sequential(*_conv(width, 1))

    def forward(self, x):
        x = self.first(x)
        bridges = []
        for shrink, block in zip(self.down_sample, self.down_path):
            bridges.append(x)
            x = block(shrink(x))
        for up, bridge in zip(self.up_path, reversed(bridges)):
            x = up(x, bridge)
        return self.last(x)
