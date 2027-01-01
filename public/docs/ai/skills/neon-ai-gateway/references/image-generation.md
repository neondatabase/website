# Generate images

Pick a model with `features.image_generation`. OpenAI models generate images through the Responses `image_generation` tool, shown here. Gemini image models return the image themselves: follow the [image generation docs](https://neon.com/docs/ai-gateway/recipes/image-generation.md). The gateway has no image model endpoint, so the AI SDK's `generateImage()` throws `NoSuchModelError`.

- **Always stream.** A non-streaming response whose image is over 655,360 bytes fails with `400: The response content length cannot be greater than 655360 bytes long`, and most images are larger than that. Use `streamText`, never `generateText`, when the image tool is attached. With the plain OpenAI SDK, pass `stream: true` to `client.responses.create()`.
- **Leave `model` off the image tool** with `@neon/ai-sdk-provider`, which picks an image model the gateway supports. With the plain OpenAI SDK, set the image model named in those docs.

```typescript
import { neon } from "@neon/ai-sdk-provider";
import { streamText } from "ai";

const result = streamText({
  model: neon("<model-id>"),
  prompt: "Generate an image of a red apple on a wooden table",
  tools: {
    image_generation: neon.tools.imageGeneration({ outputFormat: "jpeg", size: "1024x1024" }),
  },
});

for await (const part of result.fullStream) {
  if (
    part.type === "tool-result" &&
    !part.dynamic &&
    "result" in part.output &&
    typeof part.output.result === "string"
  ) {
    const image = Buffer.from(part.output.result, "base64"); // save or upload it
  }
}
```

In a chat UI, return `result.toUIMessageStreamResponse()` instead of reading the stream yourself.
