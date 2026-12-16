---
name: create-linkedin-image
description: Generate or revise a minimalist English animated GIF or static image for a LinkedIn programming post, using the project's purple diagonal gradient. Use when the user requests the actual asset.
---

# Create a LinkedIn GIF or static image

Read the selected topic's final `posts/<topic-slug>/post.txt` when available and use the visual suggestion from the conversation. Do not require or save a visual suggestion file. For legacy content without `post.txt`, read `post.md` and its image suggestion if available. When continuing the companion post skill's review workflow, wait until the user has validated the content and requested its English version before generating the image. If the user supplies or approves visual content and asks to generate it directly, use that content. Create an animated GIF by default. If the user explicitly asks for an image without requesting animation, follow the same composition and review workflow and convert the result to JPEG. If neither the intended post nor image content can be identified, ask for the missing topic or content in the user's language.

## Visual requirements

- Create a minimalist visual for a LinkedIn programming post.
- Use a diagonal gradient from `#64559A` to `#836C8B` as the background.
- Use a square composition, targeting 1200 × 1200 pixels for the final asset when supported by the generation tool.
- Use default outer margins of 6% of the canvas width on both left and right, and 6% of the canvas height on both top and bottom (72 px per side at 1200 × 1200). Scale these margins proportionally for other output sizes. Keep all text and panel edges inside this safe area; the background extends to the canvas edges. Reduce font sizes or reflow lines when necessary to fit, preserving code syntax and readability rather than shrinking the margins.
- The final result must be entirely in English, including all headings, labels, captions, and code comments. Preserve programming syntax and API identifiers.
- Show the supplied content with a clear hierarchy, readable typography, ample whitespace, and sufficient contrast against the gradient.
- Avoid unnecessary icons and decorative elements that detract from the minimalist style.
- Include short, accurate code only when it helps explain the concept. Favor one clear idea over a dense screenshot or a full tutorial.

## Generate and deliver

Create the approved composition and generate the requested asset. For static images, use the available image-generation tool with the exact English copy and code in the prompt. For GIFs that need precise code and motion, render the frames directly with Pillow or an equivalent animation tool. Use slow transitions and hold the opening and final frames long enough to read.

Inspect the result for English-only text, spelling, code accuracy, readability, gradient, margins, and consistency with the post. For a GIF, review the opening, key transitions, and final frame. Use the actual dimensions when reporting the result.

Save the asset alongside the post in `posts/<topic-slug>/`. Create the topic folder for an asset-only request. Preserve existing assets unless the user requests a revision.

- GIF. Export an animated `image.gif`. Reopen it and verify its dimensions, frames, timing, and loop.
- Static image. Convert the selected image to RGB JPEG with Python and Pillow at quality 95, preserving its dimensions. Save it as `image.jpg` and reopen it to verify JPEG decoding and dimensions.

After verification, remove the generated source and intermediate copies created for the task. Keep them if conversion or verification fails. Preserve user-provided references. Show the asset and link to the saved file in the user's language.
