# 이 프로젝트에서 Claude가 알아 둘 것

## 할 일 알림: NVIDIA 데스크톱에서 Whisper 설치 (2026-12-16 남김)

이 폴더는 OneDrive로 노트북과 데스크톱이 같이 씁니다.

- 대화를 시작하면 `nvidia-smi`로 NVIDIA 그래픽카드가 있는지 먼저 조용히 확인한다.
- **NVIDIA 그래픽카드가 있으면(데스크톱)** 첫 답에서 사용자에게 이렇게 알린다:
  "데스크톱이네요! 영상 자막용 Whisper(음성인식 모델)를 설치하기로 하셨어요. 지금 설치할까요?"
- 사용자가 하자고 하면: Python 설치 → `faster-whisper`(GPU, large-v3 모델) 설치 → 영상 음성을 `.srt` 자막으로 만들기 → ffmpeg로 영상에 자막 넣기.
  - 대상 영상: `Love is Blind (Feat. Jung Kook of BTS) [12s3TIigzeI].webm` (노트북의 다운로드 폴더에 받아 둠. 데스크톱에는 없으면 `yt-dlp "https://www.youtube.com/watch?v=12s3TIigzeI"`로 다시 받기).
  - 노래라서 가사 인식이 틀릴 수 있다고 미리 말해 준다.
- **NVIDIA 그래픽카드가 없으면(노트북, Intel Iris Xe)** 이 알림은 꺼내지 않는다.
- Whisper 설치와 자막 만들기를 마치면 이 알림 부분을 지운다.
