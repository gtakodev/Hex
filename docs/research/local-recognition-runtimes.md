# Local Recognition Runtimes for the Fedora Dictation Target

Research date: 2026-08-01. Scope: Fedora 44 KDE Wayland, Ryzen 5 2600X,
16 GiB RAM, RTX 2060 6 GiB, fully local English/French short-form prose.
Runtime performance figures below are upstream facts, not measurements on the
target machine.

## Resolution

Do not select a runtime before the on-machine benchmark in
[#10](https://github.com/gtakodev/Hex/issues/10). Advance this ordered shortlist:

1. **sherpa-onnx + Parakeet-TDT 0.6B v3 int8** is the leading candidate. It has
   one English/French model, native C/C++ integration, CPU and CUDA paths, and
   true token-level contextual biasing. Its short-fragment behavior, hotword
   setup, RAM/VRAM use, and CUDA execution on this card remain unmeasured.
2. **sherpa-onnx + Canary 180M Flash int8** is the newly surfaced lightweight
   control. It is substantially smaller, supports explicit English/French
   language selection, and was officially evaluated with sub-one-second clips
   padded to one second, but it has no sherpa-onnx hotword support.
3. **Whisper small (multilingual)** should be compared in **whisper.cpp** and
   **faster-whisper** with aligned decoding settings. This isolates the runtime
   tradeoff. Escalate only the better Whisper runtime to `large-v3-turbo` if
   small misses the agreed accuracy floor.
4. Keep **Vosk** only as a low-resource/streaming baseline, not a primary
   candidate. Its current small English/French models have attractive published
   size and memory figures but materially weaker upstream WERs and no built-in
   French punctuation model.

Whichever runtime wins should run in a disposable recognition worker. Keep the
UI/hotkey shell model-free; stop the worker after 10 idle minutes. Every
shortlisted native API can release its model, but worker exit gives the clearest
resource boundary and makes the under-100 MiB shell target independent of the
recognizer's allocator and Python runtime. Whether worker startup still meets
the 5 s cold target belongs to #10.

## Platform facts

- NVIDIA's current CUDA 13.3 Linux guide explicitly validates
  [Fedora 44 x86_64](https://docs.nvidia.com/cuda/cuda-installation-guide-linux/index.html#system-requirements).
  NVIDIA lists the
  [GeForce RTX 2060 at compute capability 7.5](https://developer.nvidia.com/cuda/gpus).
- A supported OS/driver does not make every runtime a CUDA 13 build.
  faster-whisper currently requires CTranslate2's CUDA 12 wheel plus cuBLAS and
  cuDNN 9; sherpa-onnx publishes a Linux x64 CUDA 12.x/cuDNN 9 bundle. Pin and
  verify that dependency seam rather than assuming the system's newest toolkit.
- KDE/Wayland is not material to inference. All shortlisted engines accept
  local PCM/audio data and expose Linux x86-64 process or library integration.

## Candidate facts

### whisper.cpp

- The project is a dependency-light C/C++ implementation with a
  [C API, Linux support, CPU inference, and CUDA build](https://github.com/ggml-org/whisper.cpp/blob/master/README.md#nvidia-gpu-support)
  via `-DGGML_CUDA=1`. The API loads a context with
  `whisper_init_from_file_with_params()` and
  [releases all allocated memory with `whisper_free()`](https://github.com/ggml-org/whisper.cpp/blob/master/include/whisper.h).
- Models without `.en` are multilingual. Official ggml artifacts include
  `small` at 466 MiB, `medium` at 1.5 GiB, `large-v3-turbo` at 1.5 GiB, and
  [`large-v3-turbo-q5_0` at 547 MiB](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md#available-models).
  English and French require a multilingual artifact, not an `.en` artifact.
- The project's generic memory table reports about 852 MB for small and 2.1 GB
  for medium. It does not identify these as target-machine RSS or give a turbo
  figure, so they are capacity signals only.
- `whisper_full_params` exposes an
  [initial prompt, prompt tokens, a logits filter, and GBNF grammar rules](https://github.com/ggml-org/whisper.cpp/blob/master/include/whisper.h).
  The CLI describes grammar as guided decoding with a non-grammar token penalty.
  These are not a documented soft per-phrase hotword scorer: an initial prompt
  is weak context, while a grammar can constrain valid output.
- Whisper processes audio with a sliding 30-second window and pads/trims the
  lower-level input to 30 seconds
  ([OpenAI usage](https://github.com/openai/whisper/blob/main/README.md#python-usage)).
  This establishes that short input is accepted, not its latency or dictation
  accuracy. Code and model weights are MIT licensed.
- Fedora 44 ships `whisper-cpp`/`whisper-cpp-devel` 1.8.1, but the
  [package's libraries are CPU, HIP, and OpenVINO, not CUDA](https://packages.fedoraproject.org/pkgs/whisper-cpp/whisper-cpp/fedora-44.html).
  NVIDIA acceleration therefore requires an upstream/custom build. Upstream's
  current stable release is [v1.9.1](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.9.1).

### faster-whisper / CTranslate2

- faster-whisper is a Python 3.9+ transcription pipeline over CTranslate2. The
  current GPU requirements are
  [CUDA 12 cuBLAS and cuDNN 9](https://github.com/SYSTRAN/faster-whisper/blob/master/README.md#gpu).
  CTranslate2's prebuilt binaries support NVIDIA compute capability 3.5 or
  newer, so the RTX 2060's 7.5 is in range
  ([hardware support](https://opennmt.net/CTranslate2/hardware_support.html#gpu)).
- The wrapper supports explicit `en`/`fr`, local model directories, CPU `int8`,
  CUDA `float16`, and CUDA `int8_float16`. The high-level Whisper transcription
  and audio handling remain Python code; CTranslate2 itself also exposes C++
  model primitives.
- The current transcription API exposes `initial_prompt`, `prefix`, and
  [`hotwords`](https://github.com/SYSTRAN/faster-whisper/blob/master/faster_whisper/transcribe.py),
  documented as hint phrases with no effect when `prefix` is set. The wrapper
  inserts these into Whisper's prompt construction; this is not the explicit
  token-score contextual graph used by sherpa-onnx.
- `ctranslate2.models.Whisper` has documented
  [`unload_model()` and `load_model()`](https://opennmt.net/CTranslate2/python/ctranslate2.models.Whisper.html#ctranslate2.models.Whisper.unload_model),
  and deleting the object releases its resources
  ([memory management](https://opennmt.net/CTranslate2/memory.html)).
- First-party converted artifacts include
  [`small` with a 483,546,902-byte model](https://huggingface.co/api/models/Systran/faster-whisper-small?blobs=true)
  and
  [`large-v3` with a 3,087,284,237-byte model](https://huggingface.co/api/models/Systran/faster-whisper-large-v3?blobs=true).
  The wrapper's `turbo` alias maps to a roughly 1.51 GiB converted artifact
  ([model mapping](https://github.com/SYSTRAN/faster-whisper/blob/master/faster_whisper/utils.py),
  [artifact metadata](https://huggingface.co/api/models/dropbox-dash/faster-whisper-large-v3-turbo?blobs=true)).
- The upstream benchmark measured large-v2 at 4,525 MB VRAM in FP16 and
  2,926 MB in int8 on an RTX 3070 Ti 8 GB; its CPU small/int8 run used
  1,477 MB RAM on an i7-12700K
  ([benchmark conditions](https://github.com/SYSTRAN/faster-whisper/blob/master/README.md#benchmark)).
  None of those numbers predicts RTX 2060 short-utterance memory or latency.
- faster-whisper and CTranslate2 are MIT licensed. Fedora's package index has
  [no CTranslate2 package](https://packages.fedoraproject.org/search?query=ctranslate2),
  so this path needs a pinned Python environment and NVIDIA runtime libraries.
  Current releases are
  [faster-whisper 1.2.1](https://github.com/SYSTRAN/faster-whisper/releases/tag/v1.2.1)
  and [CTranslate2 4.8.1](https://github.com/OpenNMT/CTranslate2/releases/tag/v4.8.1).

### sherpa-onnx with multilingual Parakeet

- sherpa-onnx supports Linux x64 and native C, C++, Python, Rust, and other APIs
  ([platform/API matrix](https://github.com/k2-fsa/sherpa-onnx#supported-platforms)).
  Its C example creates an offline recognizer, accepts waveform data, obtains
  text, then destroys the stream and recognizer
  ([Parakeet C example](https://github.com/k2-fsa/sherpa-onnx/blob/master/c-api-examples/nemo-parakeet-c-api.c)).
  Destroy/recreate is its model lifecycle; there is no separate documented
  offline-recognizer unload/reload operation.
- Linux GPU builds and prebuilt binaries are documented for
  [CUDA 12.x and cuDNN 9](https://k2-fsa.github.io/sherpa/onnx/install/linux.html#gpu-cuda-12-8-cudnn-9-linux-x64).
  Model configuration selects `provider="cuda"` or `provider="cpu"`.
- sherpa-onnx can also run exported multilingual Whisper models. Its C config
  exposes language and task, but sherpa hotwords are limited to transducer
  models and its Whisper config has no initial-prompt field
  ([offline ASR API](https://github.com/k2-fsa/sherpa-onnx/blob/master/sherpa-onnx/c-api/docs/offline-asr.dox)).
  This is not a better Whisper integration than the two dedicated runtimes, so
  it is not a separate benchmark candidate.
- NVIDIA's `parakeet-tdt-0.6b-v3` is a 600M-parameter FastConformer-TDT model
  that automatically detects and transcribes
  [25 European languages including English and French](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3#description).
  It accepts 16 kHz mono audio and emits punctuation/capitalization. The
  original `.nemo` and F32 safetensors artifacts are each about 2.51 GB; the
  official card says at least 2 GB RAM to load through its NeMo path. That is
  not a sherpa-onnx int8 runtime-RAM measurement.
- sherpa-onnx publishes an int8 conversion with documented files totaling
  about 640 MB (622M encoder, 12M decoder, 6.1M joiner) and a
  [487,170,055-byte compressed release artifact](https://api.github.com/repos/k2-fsa/sherpa-onnx/releases/tags/asr-models).
  The project documents CPU and NVIDIA GPU notebooks and a C/C++ CLI path
  ([model page](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/offline-transducer/nemo-transducer-models.html#sherpa-onnx-nemo-parakeet-tdt-0-6b-v3-int8-25-european-languages)).
- NVIDIA reports French WERs of 5.15 on FLEURS, 4.97 on MLS, and 6.05 on
  CoVoST, but also warns that this model is not recommended for
  word-for-word/incomplete sentences because accuracy depends on context
  ([model card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3#bias)).
  Those corpus results do not establish personal short-form dictation quality.
- The NVIDIA card lists a Turing T4 among inference test hardware but omits
  Turing from its preferred microarchitecture list. sherpa-onnx uses ONNX
  Runtime rather than NeMo. RTX 2060 execution is credible, but only #10 can
  establish operator placement, fallback, VRAM, and latency on this exact card.
- sherpa-onnx implements true contextual biasing for transducer models only,
  using `modified_beam_search`, a per-token `hotwords_score`, and optional
  per-phrase scores
  ([hotword documentation](https://k2-fsa.github.io/sherpa/onnx/hotwords/index.html)).
  Its generic NeMo TDT decoder source wires those controls into both file-level
  and per-stream context graphs
  ([implementation](https://github.com/k2-fsa/sherpa-onnx/blob/master/sherpa-onnx/csrc/offline-recognizer-transducer-nemo-impl.h)).
  The official Parakeet v2 example derives a `bpe.vocab` from `tokens.txt`
  because the model archive omits it; the v3 archive also omits `bpe.vocab`.
  Reliable English/French v3 tokenization and score calibration remain a
  benchmark hypothesis, not an established fact.
- NVIDIA also documents direct local inference through NeMo and Transformers.
  Both are Python/PyTorch stacks; the official model interface does not expose
  a dedicated unload/reload contract. Object destruction or worker exit is the
  available lifecycle boundary. Keep this direct path as a conversion-fidelity
  reference, not an application candidate.
- sherpa-onnx is Apache-2.0; Parakeet v3 is CC-BY-4.0 and requires attribution.
  There is no Fedora sherpa-onnx package, so use a pinned upstream binary or
  source build. Upstream is actively released; the current version is
  [v1.13.4](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.13.4).

### sherpa-onnx with Canary 180M Flash

- NVIDIA Canary 180M Flash is a 182M-parameter FastConformer/Transformer
  encoder-decoder supporting ASR with punctuation and capitalization in
  [English, French, German, and Spanish](https://huggingface.co/nvidia/canary-180m-flash#description).
  Unlike Parakeet v3, it takes an explicit source and target language.
- The official card lists Linux and Turing support, says the model is designed
  for audio under 40 seconds, and states that evaluation utterances shorter
  than one second were symmetrically zero-padded to one second
  ([model card](https://huggingface.co/nvidia/canary-180m-flash#performance)).
  This makes it especially relevant, but does not prove the sherpa conversion's
  accuracy or latency on tap-length clips.
- sherpa-onnx's int8 package has a documented 127M encoder and 71M decoder; its
  compressed release is 153,692,328 bytes
  ([sherpa model page](https://k2-fsa.github.io/sherpa/onnx/nemo/canary.html),
  [release metadata](https://api.github.com/repos/k2-fsa/sherpa-onnx/releases/tags/asr-models)).
  The upstream `.nemo` checkpoint is 736,665,600 bytes. No sourced runtime RAM
  or VRAM measurement was found for the sherpa int8 package.
- It uses the same sherpa C API and destroy/recreate lifecycle as Parakeet.
  sherpa's hotword documentation explicitly limits contextual biasing to
  transducers; Canary is an encoder-decoder, so it has no Recognition Hint path
  there. sherpa-onnx is Apache-2.0 and the model is CC-BY-4.0.

### Vosk baseline

- Vosk has a streaming C API, bindings, explicit model/recognizer free calls,
  endpoint controls, and a final-result call that flushes remaining short audio
  ([C header](https://github.com/alphacep/vosk-api/blob/master/src/vosk_api.h)).
- Current Apache-2.0 small models are 40M for US English and 41M for French.
  Vosk reports about 300 MB runtime memory for a typical small model. Its own
  published WERs are 9.85 on LibriSpeech for small English and 23.95 on Common
  Voice / 19.30 on mTEDx for small French
  ([model table](https://alphacephei.com/vosk/models)).
- Dynamic models can replace the recognizer grammar at runtime, but this is a
  phrase-list constraint that may emit `[unk]`, not a soft hint. English and
  French require separate model loads. The model table offers a 1.6G English
  recasing/punctuation model but no French counterpart.
- Fedora 44 packages an Apache-2.0 shared `libvosk.so` and header
  ([package](https://packages.fedoraproject.org/pkgs/vosk-api/vosk-api-devel/fedora-44.html)).
  That package's dependency list is CPU-only. Vosk's C API contains optional
  CUDA initialization, but the current user documentation does not establish a
  maintained Fedora desktop CUDA distribution; do not count on GPU acceleration.

## What issue #10 must establish

The following are hypotheses, not sourced conclusions:

| Question | Required target-machine test |
| --- | --- |
| Warm and cold latency | Measure end-of-recording to final text. Warm means worker and model resident; cold means worker absent and includes process start, model load, IPC, and first inference. Report p50/p95 against about 2 s warm and 5 s cold. |
| Memory | Measure shell RSS, worker peak/steady RSS, and `nvidia-smi` process VRAM deltas. After 10 idle minutes, stop the worker and verify shell RSS under 100 MiB and no worker VRAM. Do not substitute artifact size. |
| Short-form quality | Use matched English/French personal prose at less than 1 s, 1-3 s, and 3-12 s, including fragments, complete sentences, silence, names, punctuation, accents, and code-switching. Score normalized WER plus exact critical-name success and hallucinations. |
| CUDA reality | Confirm logs/provider data show GPU execution and record CPU fallback. Test CPU fallback separately. A build loading successfully is not evidence that all material operators ran on CUDA. |
| Recognition Hints | On the same rare-name set, compare no hints and hints. For Parakeet test generated `bpe.vocab`, per-stream EN/FR phrases, multiple scores, over-bias errors, and modified-beam latency. For Whisper compare `initial_prompt`/`hotwords`; do not label grammar-constrained output as soft hints. |
| Model choice | First compare Whisper small in both Whisper runtimes with explicit language and aligned beam settings. Compare sherpa Parakeet v3 int8 and Canary int8 on CPU and CUDA. Escalate only the winning Whisper runtime to turbo if accuracy requires it. |
| Lifecycle reliability | Repeat warm use, 10-minute unload, cold restart, cancellation, and crash recovery. Verify model files are local and no runtime network access occurs. |

Upstream throughput and WER tables are useful priors, but none uses this CPU,
GPU, 6 GiB VRAM limit, personal microphone, short-utterance distribution, or
Recognition Hint vocabulary.

## Packaging and decision implications

- Prefer a versioned worker bundle over ambient Python/system libraries. Record
  the runtime, model checksum/license, ONNX Runtime or CTranslate2 version,
  CUDA/cuDNN major versions, and CPU fallback in diagnostics.
- whisper.cpp has the simplest MIT native integration and a Fedora CPU library,
  but CUDA still needs a custom build. sherpa-onnx has the best common native
  interface for Parakeet and Canary, but must be vendored or built. faster-whisper
  has the cleanest explicit model unload API and a strong CUDA path, but carries
  Python/PyAV/tokenizer/CTranslate2 packaging. Direct NeMo/Transformers Parakeet
  is credible for research but adds the largest Python/PyTorch stack and no
  advantage over the sherpa candidates for this application; do not benchmark
  it unless the ONNX conversion fails fidelity checks.
- If the application language is already selected, Canary's explicit source
  language avoids short-clip language detection. Parakeet v3 auto-detects;
  Whisper accepts explicit `en`/`fr`. The product contract for automatic versus
  selected language should be resolved in #9 rather than hidden in runtime
  defaults.

## Newly surfaced fog

No map edit is required. Add these acceptance edges to existing tickets:

- **#10:** include Canary 180M Flash int8; prove Parakeet v3 hotwords with a
  derived `bpe.vocab`; measure actual CUDA placement; and test the full
  worker-exit cold path.
- **#5:** distinguish soft contextual biasing, Whisper prompt context, and hard
  grammar restriction. They cannot share one promised "Recognition Hint"
  behavior without backend-specific acceptance tests.
- **#16:** make the recognizer a disposable worker unless #10 proves an
  in-process runtime can unload while keeping the shell below 100 MiB.

If those edges need separate tickets, use these precise titles:

1. `Prove a pinned Fedora 44 CUDA worker bundle on RTX 2060 (CC 7.5)`
2. `Validate English/French Parakeet v3 contextual biasing from tokens.txt`

Both are verification tasks feeding #10/#9, not new top-level product decisions.
