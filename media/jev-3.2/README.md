# APEXREST 3.2 with Jev

[![APEXREST 3.2 for Oracle APEX. With Jev, the plugin made ten edits in half the time.](en/apexrest-jev-en-ribbon.png)](en/apexrest-jev-en-4x5.mp4)

The **[English feed video](en/apexrest-jev-en-4x5.mp4)** is ready for LinkedIn. The 28.5-second animation uses the APEXREST wordmark, keycaps and diagrams. All copy is on screen. The English cut has an original instrumental soundtrack without narration. The Ukrainian cut is silent.

| Format | English | Ukrainian |
| --- | --- | --- |
| Feed · 1080 × 1350 | [MP4 with music](en/apexrest-jev-en-4x5.mp4) | [MP4](uk/apexrest-jev-uk-4x5.mp4) |
| Widescreen · 1920 × 1080 | [MP4 with music](en/apexrest-jev-en-16x9.mp4) | [MP4](uk/apexrest-jev-uk-16x9.mp4) |
| Cover · 1080 × 1350 | [JPEG](en/apexrest-jev-en-cover.jpg) | [JPEG](uk/apexrest-jev-uk-cover.jpg) |
| Ribbon · 2880 × 360 | [PNG](en/apexrest-jev-en-ribbon.png) | [PNG](uk/apexrest-jev-uk-ribbon.png) |
| Storyboard · 2790 × 2056 | [JPEG](en/apexrest-jev-en-storyboard.jpg) | [JPEG](uk/apexrest-jev-uk-storyboard.jpg) |
| Timing and on-screen copy | [English](source/en.json) | [Ukrainian](source/uk.json) |

The [transparent Jev key](jev-key.png), [WAV master](audio/apexrest-jev.wav), [MP3 preview](audio/apexrest-jev.mp3) and [editable animation](source/) are included. The [benchmark](benchmark/) contains the measurements, accuracy, input cost estimates and an offline check.

## Suggested LinkedIn copy

We added Jev to APEXREST. In a test of ten consecutive Oracle APEX edits, our plugin went from 10.20 seconds to 5.09 seconds, including the final save.

What happens when you ask for “one more column of cards”?

TypeSafe Jev 1.16.0 can classify both text and images. It matches your request to a component and can check the current layout in a screenshot. APEXREST reads the saved settings, turns three columns into four and updates the local preview.

One request can cover up to ten components. In our test, keeping the changes in a draft brought the number of plugin calls down from 60 to 11.

The 2× comparison uses APEXREST 3.1 with a separate search per component. With one search per edit, 3.1 took 5.78 seconds. We timed plugin work, excluding agent reasoning and screen capture.

[See the measurements](https://github.com/apexrest-dev/apexrest/tree/main/media/jev-3.2/benchmark) · [Explore APEXREST](https://apex.rest/)

#OracleAPEX #APEXREST #Jev

## English storyboard

[![Eight frames showing the Jev integration, a three-to-four-column edit, grouped settings, plugin calls, timing comparison and APEXREST logo.](en/apexrest-jev-en-storyboard.jpg)](en/apexrest-jev-en-storyboard.jpg)

The card animation illustrates an edit. The measured sequence changed two charts and two date pickers. See [the workflow guide](https://github.com/apexrest-dev/apexrest/blob/main/docs/jev.md) for the opt-in settings, local bounds and screenshot privacy requirements.
