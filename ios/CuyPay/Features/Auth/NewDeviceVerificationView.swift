import SwiftUI

/// Ingreso desde un dispositivo nuevo: códigos al celular y al correo y, si la cuenta está
/// verificada, validación facial con Sumsub (prueba de vida + comparación con tu verificación).
struct NewDeviceVerificationView: View {
    @Environment(AppModel.self) private var app
    let stepUp: LoginStepUp
    var isPasswordReset = false
    var onAuthenticated: () -> Void

    @State private var phoneCode = ""
    @State private var emailCode = ""
    @State private var isWorking = false
    @State private var stage: Stage = .codes
    @State private var errorMessage: String?
    @State private var resendCooldown = 0
    @FocusState private var focused: Field?

    private enum Field { case phone, email }
    private enum Stage { case codes, face, checkingFace }

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                header

                switch stage {
                case .codes:
                    codesForm
                case .face, .checkingFace:
                    faceStep
                }

                if let errorMessage {
                    ErrorBanner(message: errorMessage)
                }
            }
            .padding(24)
        }
        .scrollIndicators(.hidden)
        .navigationTitle(isPasswordReset ? "Recuperar contraseña" : "Nuevo dispositivo")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { focused = .phone }
        .task(id: resendCooldown) {
            guard resendCooldown > 0 else { return }
            try? await Task.sleep(for: .seconds(1))
            resendCooldown -= 1
        }
    }

    private var header: some View {
        VStack(spacing: 10) {
            Image(systemName: stage == .codes ? "iphone.badge.exclamationmark" : "faceid")
                .font(.system(size: 44, weight: .light))
                .foregroundStyle(Theme.blueSolid)
                .contentTransition(.symbolEffect(.replace))
            Text(stage == .codes ? "Confirma que eres tú" : "Validación facial")
                .font(Theme.font(24, weight: .extrabold, relativeTo: .title2))
            Text(stage == .codes
                 ? (isPasswordReset
                    ? (stepUp.needsEmailCode
                       ? "Para cambiar tu contraseña te enviamos un código a tu celular y otro a tu correo."
                       : "Para cambiar tu contraseña te enviamos un código a tu celular.")
                    : stepUp.needsEmailCode
                    ? "Es la primera vez que ingresas desde este dispositivo. Te enviamos un código a tu celular y otro a tu correo."
                    : "Es la primera vez que ingresas desde este dispositivo. Te enviamos un código a tu celular.")
                 : "Mira a la cámara unos segundos. Compararemos tu rostro con tu verificación de identidad.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.top, 8)
    }

    // MARK: Códigos

    private var codesForm: some View {
        VStack(spacing: 14) {
            codeField(title: "Código enviado a \(stepUp.phoneMasked)", systemImage: "message.fill", text: $phoneCode, field: .phone)
            if stepUp.needsEmailCode {
                codeField(title: "Código enviado a \(stepUp.emailMasked)", systemImage: "envelope.fill", text: $emailCode, field: .email)
            }

            PrimaryButton(
                title: stepUp.requiresFace ? "Continuar" : "Ingresar",
                isLoading: isWorking,
                isEnabled: phoneCode.count == 6 && (!stepUp.needsEmailCode || emailCode.count == 6)
            ) {
                Task { await verifyCodes() }
            }
            .padding(.top, 6)

            Button {
                Task { await resend() }
            } label: {
                Text(resendCooldown > 0 ? "Reenviar códigos en \(resendCooldown) s" : "Reenviar códigos")
                    .font(.subheadline.weight(.medium))
            }
            .disabled(resendCooldown > 0 || isWorking)

            if stepUp.requiresFace {
                Label("Después te pediremos una validación facial.", systemImage: "faceid")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
    }

    private func codeField(title: String, systemImage: String, text: Binding<String>, field: Field) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(title, systemImage: systemImage)
                .font(.caption.weight(.semibold))
                .foregroundStyle(.secondary)
            TextField("000000", text: text)
                .keyboardType(.numberPad)
                .textContentType(.oneTimeCode)
                .font(Theme.fixedMono(22, weight: .semibold))
                .tracking(6)
                .focused($focused, equals: field)
                .padding(14)
                .glassEffect(.regular, in: .rect(cornerRadius: 16))
                .onChange(of: text.wrappedValue) { _, value in
                    let digits = String(value.filter(\.isASCIIDigit).prefix(6))
                    if digits != value { text.wrappedValue = digits }
                    if digits.count == 6, field == .phone, stepUp.needsEmailCode { focused = .email }
                }
        }
    }

    // MARK: Rostro

    private var faceStep: some View {
        VStack(spacing: 16) {
            ZStack {
                Circle()
                    .strokeBorder(Theme.blueSolid.opacity(0.25), lineWidth: 6)
                    .frame(width: 140, height: 140)
                Image(systemName: "person.crop.circle.badge.checkmark")
                    .font(.system(size: 64, weight: .light))
                    .foregroundStyle(Theme.blueSolid)
            }
            .padding(.vertical, 8)

            GlassCard {
                VStack(alignment: .leading, spacing: 10) {
                    Label("Busca un lugar con buena luz.", systemImage: "sun.max.fill")
                    Label("Quítate gafas oscuras o gorra.", systemImage: "eyeglasses")
                    Label("Sigue las indicaciones en pantalla.", systemImage: "hand.point.up.left.fill")
                }
                .font(.subheadline)
                .symbolRenderingMode(.hierarchical)
            }

            PrimaryButton(
                title: stage == .checkingFace ? "Verificando…" : "Iniciar validación facial",
                systemImage: "faceid",
                isLoading: isWorking
            ) {
                Task { await runFace() }
            }
            .disabled(isWorking)
        }
    }

    // MARK: Acciones

    private func verifyCodes() async {
        isWorking = true
        errorMessage = nil
        defer { isWorking = false }
        do {
            let result = try await app.api.verifyLoginStepUp(ticketId: stepUp.ticketId, phoneCode: phoneCode, emailCode: stepUp.needsEmailCode ? emailCode : nil)
            switch result {
            case .session(let session):
                app.didAuthenticate(session.user)
                onAuthenticated()
            case .face(let face):
                withAnimation(.snappy) { stage = .face }
                await runFace(initialToken: face.token)
            }
        } catch {
            errorMessage = error.userMessage
        }
    }

    private func runFace(initialToken: String? = nil) async {
        isWorking = true
        errorMessage = nil
        defer { isWorking = false }
        let api = app.api
        let ticketId = stepUp.ticketId
        do {
            let token: String
            if let initialToken {
                token = initialToken
            } else {
                token = try await api.loginStepUpFaceToken(ticketId: ticketId).token
            }
            let finished = try await app.runFaceCheck(token: token) {
                try await api.loginStepUpFaceToken(ticketId: ticketId).token
            }
            guard finished else {
                errorMessage = (isPasswordReset
                    ? String(localized: "Necesitamos la validación facial para cambiar tu contraseña.")
                    : String(localized: "Necesitamos la validación facial para registrar este dispositivo."))
                return
            }
            withAnimation(.snappy) { stage = .checkingFace }
            for attempt in 0..<15 {
                do {
                    let session = try await api.completeLoginStepUp(ticketId: ticketId)
                    app.didAuthenticate(session.user)
                    onAuthenticated()
                    return
                } catch APIError.server(_, .facePending, _, _) where attempt < 14 {
                    try? await Task.sleep(for: .seconds(2))
                }
            }
            stage = .face
        } catch {
            stage = .face
            errorMessage = error.userMessage
        }
    }

    private func resend() async {
        errorMessage = nil
        do {
            try await app.api.resendLoginStepUp(ticketId: stepUp.ticketId)
            resendCooldown = 30
        } catch {
            errorMessage = error.userMessage
        }
    }
}
