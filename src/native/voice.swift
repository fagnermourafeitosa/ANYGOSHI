import AVFAudio
import Foundation
import FoundationModels
import Speech

@Generable
enum Form: String, Encodable {
    case atual, retrato, lua
}

@Generable
enum Mood: String, Encodable {
    case calmo, alegre, curioso, acolhedor
}

@Generable
enum Pace: String, Encodable {
    case lento, natural, animado
}

@Generable
struct Reply: Encodable {
    @Guide(description: "Uma resposta falada de uma ou duas frases curtas em português brasileiro.")
    let fala: String
    @Guide(description: "Forma atual, retrato ou lua. Transforme-se quando o pedido ou o contexto sugerir um gesto claro.")
    let forma: Form
    let humor: Mood
    let ritmo: Pace
}

struct Turn: Encodable {
    let transcript: String
    let reply: Reply?
    let notice: String?
}

let locale = Locale(identifier: "pt-BR")

func transcribe(_ file: URL) async throws -> String {
    let transcriber = SpeechTranscriber(locale: locale, preset: .transcription)
    if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
        try await request.downloadAndInstall()
    }
    let analyzer = SpeechAnalyzer(modules: [transcriber])
    let audioFile = try AVAudioFile(forReading: file)
    async let transcript: String = {
        var result = ""
        for try await segment in transcriber.results {
            if segment.isFinal {
                result += String(segment.text.characters)
            }
        }
        return result.trimmingCharacters(in: .whitespacesAndNewlines)
    }()
    try await analyzer.start(inputAudioFile: audioFile, finishAfterFile: true)
    return try await transcript
}

func respond(_ transcript: String, elapsed: Double) async -> Turn {
    if transcript.isEmpty {
        return Turn(transcript: "", reply: nil, notice: "Não entendi a fala. Tente novamente.")
    }
    let model = SystemLanguageModel.default
    guard model.isAvailable else {
        let notice: String
        switch model.availability {
        case .unavailable(.appleIntelligenceNotEnabled):
            notice = "Ative a Apple Intelligence para ouvir respostas."
        case .unavailable(.modelNotReady):
            notice = "O Mac ainda está preparando o modelo de resposta."
        default:
            notice = "O modelo local ainda não está disponível."
        }
        return Turn(transcript: transcript, reply: nil, notice: notice)
    }
    let words = transcript.split(whereSeparator: \.isWhitespace).count
    let wordsPerMinute = Int(Double(words) * 60 / max(elapsed, 1))
    let session = LanguageModelSession(model: model, instructions: """
        Você é o Anygoshi, um companheiro feito de partículas. Converse de forma natural e breve em português brasileiro.
        Use o conteúdo da fala para escolher o humor da resposta. Use o ritmo aproximado apenas para ajustar a cadência,
        sem atribuir emoções com base na velocidade. Você pode manter a forma atual, formar o retrato ou virar uma lua.
        Respeite pedidos de transformação para uma das formas disponíveis. Responda com uma ou duas frases faláveis.
        """)
    do {
        let response = try await session.respond(
            to: "Ritmo aproximado: \(wordsPerMinute) palavras por minuto.\nFala transcrita: \(transcript)",
            generating: Reply.self
        )
        return Turn(transcript: transcript, reply: response.content, notice: nil)
    } catch {
        return Turn(transcript: transcript, reply: nil, notice: "O modelo local não conseguiu responder agora.")
    }
}

do {
    let arguments = CommandLine.arguments
    guard arguments.count == 3, let elapsed = Double(arguments[2]), elapsed.isFinite else {
        exit(2)
    }
    let transcript = try await transcribe(URL(fileURLWithPath: arguments[1]))
    let turn = await respond(transcript, elapsed: elapsed)
    let encoded = try JSONEncoder().encode(turn)
    FileHandle.standardOutput.write(encoded)
} catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
}
