# KS Client Beta 1.0.75

- Matches reuse texture storage and batch spatial audio updates to reduce frame time spikes.
- Software rendering can now slow down submissions when the GPU queue fills up. Adaptive resolution has two extra steps.
- The client improves recovery from WebGL loss and retries a crashed match renderer once per minute at most.
