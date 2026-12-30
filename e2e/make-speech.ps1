# Makes e2e/speech.wav, the clip that Chrome's pretend microphone plays in the preview tests.
# It uses a Windows computer voice, so no real person's recording is in the repo. From the repo folder in WSL:
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(wslpath -w e2e/make-speech.ps1)" "$(wslpath -w e2e)\speech.wav"
param([string]$out)
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, 'Sixteen', 'Mono')
$voice.SetOutputToWaveFile($out, $format)
$voice.SpeakSsml('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">Good morning everyone. My name is Ada.<break time="2500ms"/>Um, I am learning to speak in front of people. It is, you know, a big step for me.<break time="500ms"/></speak>')
$voice.Dispose()
