"""Guard the Expo app configs' permission surface (issue #128).

Bare `expo-location` / `expo-image-picker` plugins ship generic iOS purpose
strings, and bare image-picker adds RECORD_AUDIO + a microphone purpose
string even though no app records audio. The farmer app has no photo feature
at all, yet the image-picker library manifest adds CAMERA. These tests pin
the least-privilege config so a future plugin/dependency change cannot
silently widen what the Play data-safety / App Store privacy answers claim.
"""
import json
from pathlib import Path

APPS = Path(__file__).resolve().parents[2] / "apps"
APP_NAMES = ("farmer", "shop", "delivery")
LOCATION_PERMISSIONS = {
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
}


def load(app):
    return json.loads((APPS / app / "app.json").read_text())["expo"]


def plugin_props(config, name):
    for plugin in config["plugins"]:
        if isinstance(plugin, list) and plugin[0] == name:
            return plugin[1]
    raise AssertionError(f"{name} must be configured with explicit props, not bare")


def assert_purpose_string(value, app):
    assert isinstance(value, str) and len(value) > 40, (app, value)
    assert "$(PRODUCT_NAME)" not in value, (app, value)  # not Expo's generic default
    assert "RythuLink" in value, (app, value)


def test_android_permissions_are_location_only():
    for app in APP_NAMES:
        android = load(app)["android"]
        assert set(android["permissions"]) == LOCATION_PERMISSIONS, app
        assert "android.permission.RECORD_AUDIO" in android["blockedPermissions"], app


def test_no_microphone_anywhere():
    for app in APP_NAMES:
        props = plugin_props(load(app), "expo-image-picker")
        assert props["microphonePermission"] is False, app


def test_farmer_has_no_camera_or_photos():
    config = load("farmer")
    props = plugin_props(config, "expo-image-picker")
    assert props["cameraPermission"] is False
    assert props["photosPermission"] is False
    assert "android.permission.CAMERA" in config["android"]["blockedPermissions"]


def test_shop_and_delivery_photo_purpose_strings():
    for app in ("shop", "delivery"):
        props = plugin_props(load(app), "expo-image-picker")
        assert_purpose_string(props["cameraPermission"], app)
        assert_purpose_string(props["photosPermission"], app)


def test_location_is_foreground_only_with_purpose_string():
    for app in APP_NAMES:
        props = plugin_props(load(app), "expo-location")
        assert_purpose_string(props["locationWhenInUsePermission"], app)
        assert props["locationAlwaysAndWhenInUsePermission"] is False, app
        assert props["locationAlwaysPermission"] is False, app
        assert props["motionUsagePermission"] is False, app


def test_package_and_bundle_ids_distinct_and_consistent():
    ids = []
    for app in APP_NAMES:
        config = load(app)
        assert config["android"]["package"] == config["ios"]["bundleIdentifier"], app
        ids.append(config["android"]["package"])
    assert len(set(ids)) == len(APP_NAMES)
