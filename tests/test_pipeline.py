import json
from pathlib import Path

import cv2
import numpy as np
import pytest

from backend.models import registry
from backend.pipelines import colour, cracks

PHOTOS = Path(__file__).parent.parent / "frontend/public/photos"


def scene(h=360, w=480):
    y, x = np.mgrid[0:h, 0:w]
    img = np.stack([60 + x * 0.25, 90 + y * 0.2, 150 - x * 0.15], axis=2)
    img[100:220, 80:200] = (170, 60, 50)
    img[180:320, 280:420] = (60, 130, 70)
    img[30:80, 360:440] = 245    # like most photos, it has something white and something black
    img[250:330, 40:120] = 12
    return np.clip(img, 0, 255).astype(np.uint8)


def fade(img):
    grey = img.mean(axis=2, keepdims=True)
    return np.clip((grey + (img - grey) * 0.4) * (0.55, 0.48, 0.4) + (90, 78, 58), 0, 255).astype(np.uint8)


def crack(img):
    mask = np.zeros(img.shape[:2], np.uint8)
    cv2.polylines(mask, [np.int32([(10, 20), (120, 90), (240, 150), (330, 170), (470, 300)])], False, 255, 3)
    out = img.copy()
    out[mask > 0] = (240, 236, 226)
    return out, mask


def tintype(img):
    """Dark brown plate: deep blacks, no whites, and a varnish stain that varies across it."""
    grey = np.repeat(img.mean(axis=2, keepdims=True), 3, axis=2) * 0.36 + 28
    stain = np.linspace(-1, 1, img.shape[1])[None, :, None] ** 2 * (4, 2, -9)
    return np.clip(grey * (1.02, 1, 0.82) + stain, 0, 255).astype(np.uint8)


needs_cracks = pytest.mark.skipif(not registry.BY_KEY["cracks"].present, reason="models not downloaded")


@pytest.fixture
def no_models(monkeypatch):
    def unavailable(key):
        raise registry.ModelUnavailable("not installed")
    monkeypatch.setattr(registry, "get", unavailable)


@needs_cracks
@pytest.mark.parametrize("negative", [False, True], ids=["pale", "dark"])
def test_detect_finds_the_crack_and_little_else(negative):
    damaged, truth = crack(fade(scene()))
    found = cracks.detect(255 - damaged if negative else damaged) > 0
    assert (found & (truth > 0)).sum() / (truth > 0).sum() > 0.9
    assert found.mean() < 0.06


@needs_cracks
def test_higher_sensitivity_marks_more():
    damaged, _ = crack(fade(scene()))
    areas = [(cracks.detect(damaged, s) > 0).mean() for s in (0, 40, 100)]
    assert areas == sorted(areas) and areas[0] < areas[2]


@needs_cracks
@pytest.mark.parametrize("name", ["picnic-1974", "couple-1940", "family-1940", "portrait-1895"])
def test_real_old_photos_are_left_alone(name):
    """These have no cracks. The first version marked collars, leaves and faces in photos like them."""
    photo = cv2.cvtColor(cv2.imread(str(PHOTOS / f"{name}.jpg")), cv2.COLOR_BGR2RGB)
    assert (cracks.detect(photo) > 0).mean() < 0.01


def test_basic_crack_finder_takes_over_without_the_model(no_models):
    damaged, truth = crack(fade(scene()))
    found = cracks.detect(damaged) > 0
    assert (found & (truth > 0)).sum() / (truth > 0).sum() > 0.9


def test_detect_leaves_a_clean_photo_alone():
    assert (cracks.detect(scene()) > 0).mean() < 0.01


def test_repair_only_changes_marked_pixels(no_models):
    damaged, truth = crack(fade(scene()))
    fixed, warnings = cracks.repair(damaged, truth)
    far = cv2.dilate(truth, np.ones((13, 13), np.uint8)) == 0
    assert np.array_equal(fixed[far], damaged[far])
    assert np.abs(fixed[truth > 0].astype(int) - fade(scene())[truth > 0]).mean() < 15
    assert "basic crack filler" in warnings[0]


def test_empty_mask_changes_nothing():
    img = scene()
    assert np.array_equal(cracks.repair(img, np.zeros(img.shape[:2], np.uint8))[0], img)


def test_surviving_colour_tells_faded_from_sepia():
    grey = np.repeat(scene().mean(axis=2, keepdims=True), 3, axis=2)
    sepia = np.clip(grey * (0.7, 0.6, 0.45) + (60, 45, 25), 0, 255).astype(np.uint8)
    assert colour.surviving_colour(grey.astype(np.uint8)) < 0.9
    assert colour.surviving_colour(sepia) < 0.9
    assert colour.surviving_colour(fade(scene())) > 0.9


def test_tintype_counts_as_black_and_white():
    plate = tintype(scene())
    assert colour.surviving_colour(plate) > 0.9    # the stain alone looks like faint colour
    info = colour.restore(plate, "faithful")[2]
    assert info["black_and_white"] and json.dumps(info)    # the job record is stored as JSON
    assert not colour.restore(fade(scene()), "faithful")[2]["black_and_white"]


def test_real_tintype_and_faded_photo_are_told_apart():
    read = lambda n: cv2.cvtColor(cv2.imread(str(PHOTOS / n)), cv2.COLOR_BGR2RGB)  # noqa: E731
    assert colour.restore(read("portrait-1895.jpg"), "faithful")[2]["black_and_white"]
    assert not colour.restore(read("picnic-1974.jpg"), "faithful")[2]["black_and_white"]
    assert not colour.restore(read("../samples/cat-damaged.jpg"), "faithful")[2]["black_and_white"]


def test_faithful_colour_moves_towards_the_original():
    true, old = scene(), fade(scene())
    new, warnings, info = colour.restore(old, "faithful", 0.8)
    error = lambda a: np.abs(a.astype(int) - true).mean()  # noqa: E731
    assert error(new) < error(old) * 0.75
    assert not warnings and not info["black_and_white"]


def test_black_and_white_photo_is_reported_as_a_guess(no_models):
    grey = np.repeat(scene().mean(axis=2, keepdims=True), 3, axis=2).astype(np.uint8)
    _, warnings, info = colour.restore(grey, "faithful", 0.8)
    assert info["black_and_white"] and "stays black and white" in warnings[0]


@pytest.mark.skipif(not all(m.present for m in registry.CATALOG), reason="models not downloaded")
def test_real_models_run():
    from backend.pipelines import enhance

    damaged, truth = crack(fade(scene()))
    fixed, warnings = cracks.repair(damaged, truth)
    assert not warnings
    out, warnings, _ = colour.restore(fixed, "auto", 0.8, truth)
    assert not warnings and out.shape == damaged.shape
    assert enhance.faces(out)[2] == {"faces": 0}
    assert enhance.upscale(out)[0].shape == (720, 960, 3)


@pytest.mark.skipif(not registry.BY_KEY["lama"].present, reason="models not downloaded")
def test_jpeg_halos_do_not_become_dark_lines():
    photo = cv2.resize(fade(scene()), (1200, 900), interpolation=cv2.INTER_CUBIC)
    truth = np.zeros((900, 1200), np.uint8)
    cv2.polylines(truth, [np.int32([(20, 700), (400, 560), (640, 620), (1180, 200)])], False, 255, 5, cv2.LINE_AA)
    alpha = truth[..., None] / 255
    damaged = (photo * (1 - alpha) + np.array([240, 234, 222]) * alpha).astype(np.uint8)
    damaged = cv2.imdecode(cv2.imencode(".jpg", damaged, [cv2.IMWRITE_JPEG_QUALITY, 85])[1], cv2.IMREAD_COLOR)
    fixed, _ = cracks.repair(damaged, cracks.detect(damaged))
    difference = np.abs(fixed.astype(int) - photo).mean(axis=2)[truth > 0]
    assert np.percentile(difference, 95) < 12
