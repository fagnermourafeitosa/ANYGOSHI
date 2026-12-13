// anygoshi-voice <turn.wav>
// Transcribes a recording in Brazilian Portuguese with SpeechAnalyzer and prints
// {"transcript": "..."} on stdout. Downloads the speech model the first time.
import AVFAudio
import Foundation
import Speech

struct Output: Encodable {
    let transcript: String
}

func transcribe(_ file: URL) async throws -> String {
    let transcriber = SpeechTranscriber(locale: Locale(identifier: "pt-BR"), preset: .transcription)
    if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
        try await request.downloadAndInstall()
    }
    let analyzer = SpeechAnalyzer(modules: [transcriber])
    let audioFile = try AVAudioFile(forReading: file)
    async let transcript: String = {
        var result = ""
        for try await segment in transcriber.results where segment.isFinal {
            result += String(segment.text.characters)
        }
        return result.trimmingCharacters(in: .whitespacesAndNewlines)
    }()
    try await analyzer.start(inputAudioFile: audioFile, finishAfterFile: true)
    return try await transcript
}

do {
    guard CommandLine.arguments.count == 2 else { exit(2) }
    let transcript = try await transcribe(URL(fileURLWithPath: CommandLine.arguments[1]))
    FileHandle.standardOutput.write(try JSONEncoder().encode(Output(transcript: transcript)))
} catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
}
