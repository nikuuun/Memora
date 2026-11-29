"""
The keywords Memora can find, written as plain-English prompts.

This is zero-shot classification: nothing is trained. CLIP compares a photo
with each prompt and says how well they match. To add a keyword, add a Label
with a few prompts. To make one more accurate, improve its prompts and check
the result with eval.py on your own photos.

Labels sit in groups. Inside a group the labels compete (a photo is a
screenshot OR a receipt OR a normal photo), so scores in a group add up to 1.
Labels with emit=False are "everything else" options: they give the model
somewhere to put photos that aren't a match, and are never returned as tags.

Bump LABELS_VERSION whenever you change prompts or thresholds, so the app
re-tags photos it has already done.
"""

from dataclasses import dataclass

LABELS_VERSION = "1"


@dataclass(frozen=True)
class Label:
    id: str  # stored in the app as "ai:<id>"; never rename once shipped
    prompts: list[str]
    emit: bool = True


@dataclass(frozen=True)
class Group:
    id: str
    labels: list[Label]
    threshold: float  # minimum score (0-1) for a tag
    max_tags: int = 1


GROUPS: list[Group] = [
    # What kind of image is it? Good for cleaning: screenshots, receipts, memes.
    Group(
        id="kind",
        threshold=0.55,
        labels=[
            Label("photo", ["a photo taken with a phone camera", "a candid snapshot", "a picture of a real scene"], emit=False),
            Label("screenshot", ["a screenshot of a phone screen", "a screenshot of a chat conversation", "a screenshot of an app"]),
            Label("document", ["a photo of a document", "a photo of a printed page of text", "a scanned form"]),
            Label("receipt", ["a photo of a receipt", "a store receipt with prices"]),
            Label("notes", ["a photo of a whiteboard", "a photo of lecture slides on a screen", "handwritten notes on paper"]),
            Label("meme", ["an internet meme with caption text", "a funny meme image"]),
        ],
    ),
    # Who is in it?
    Group(
        id="people",
        threshold=0.5,
        labels=[
            Label("nobody", ["a photo with no people in it", "a photo of an object", "a landscape with no people"], emit=False),
            Label("person", ["a photo of a person"], emit=False),
            Label("selfie", ["a selfie taken at arm's length", "a close-up selfie of a face"]),
            Label("group", ["a group photo of several friends", "a group of people posing together"]),
            Label("candid", ["a candid photo of people not looking at the camera"]),
        ],
    ),
    # What is it of? Up to two of these.
    Group(
        id="scene",
        threshold=0.3,
        max_tags=2,
        labels=[
            Label("other", ["a photo", "a photo of something ordinary"], emit=False),
            Label("food", ["a photo of food", "a plate of food at a restaurant", "a drink in a cafe"]),
            Label("pets", ["a photo of a dog", "a photo of a cat", "a pet animal"]),
            Label("nature", ["a landscape photo of nature", "mountains and forest", "a hiking trail"]),
            Label("beach", ["a photo of a beach", "the ocean and sand"]),
            Label("sky", ["a sunset", "a photo of the sky and clouds"]),
            Label("city", ["a city street", "buildings and city skyline"]),
            Label("party", ["a party with friends", "a concert crowd", "people celebrating at night"]),
            Label("flowers", ["a photo of flowers", "plants in a garden"]),
            Label("art", ["a painting in a museum", "an art exhibition"]),
            Label("snow", ["a snowy winter scene"]),
            Label("car", ["a photo of a car"]),
            Label("sports", ["people playing sports", "a sports game in a stadium"]),
        ],
    ),
    # Is it a bad shot? Each of these is a yes/no pair.
    Group(
        id="blurry",
        threshold=0.75,
        labels=[
            Label("sharp", ["a sharp, in-focus photo"], emit=False),
            Label("blurry", ["a blurry, out-of-focus photo", "a photo with motion blur"]),
        ],
    ),
    Group(
        id="dark",
        threshold=0.8,
        labels=[
            Label("lit", ["a well-lit photo"], emit=False),
            Label("dark", ["a very dark, underexposed photo", "a photo taken in the dark by accident"]),
        ],
    ),
]
