import SwiftUI
import UIKit

/// Recibir: selector COP / BRL.
/// - COP: llave Bre-B propia (grande, copiar/compartir, QR) o generarla automáticamente por el sistema (🔐).
/// - BRL: llave Pix asignada por el equipo Neo a solicitud del cliente; lo que entra en reales se convierte a COP.
struct ReceiveView: View {
    @Environment(AppModel.self) private var app
    @Environment(WalletStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    @State private var isCreating = false
    @State private var isChanging = false
    @State private var isDeleting = false
    @State private var showRegenerateConfirm = false
    @State private var showDeleteConfirm = false
    @State private var showKYCSheet = false
    @State private var errorMessage: String?
    @State private var copied = false
    @State private var didDeleteKey = false
    @State private var createdCount = 0
    @State private var deletedCount = 0
    @State private var currency: Currency = .cop
    @State private var pix: PixKeyInfo?
    @State private var isRequestingPix = false
    @State private var pixCopied = false

    var body: some View {
        NavigationStack {
            ZStack {
                BrandBackground()
                ScrollView {
                    VStack(spacing: 20) {
                        Picker("Moneda", selection: $currency) {
                            Text(verbatim: "COP · Bre-B").tag(Currency.cop)
                            Text(verbatim: "BRL · Pix").tag(Currency.brl)
                        }
                        .pickerStyle(.segmented)
                        .padding(.top, 8)
                        .onChange(of: currency) { _, _ in errorMessage = nil }

                        if currency == .brl {
                            pixContent
                        } else {
                            Group {
                                if !store.brebKeyLoaded {
                                    ProgressView("Cargando tu llave…")
                                        .padding(.top, 80)
                                } else if let key = store.brebKey {
                                    keyContent(key)
                                } else if !app.isKYCApproved {
                                    kycRequired
                                } else {
                                    createContent
                                }
                            }
                            .id(store.brebKey?.id ?? "create-breb-key")
                        }

                        if let errorMessage {
                            ErrorBanner(message: errorMessage)
                        }
                    }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 24)
                    .animation(.snappy, value: store.brebKey?.id)
                }
                .scrollIndicators(.hidden)
            }
            .navigationTitle("Recibir")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    CloseToolbarButton { dismiss() }
                }
            }
            .task {
                await store.refreshBrebKey()
            }
            .sensoryFeedback(.success, trigger: copied) { _, newValue in newValue }
            .sensoryFeedback(.success, trigger: pixCopied) { _, newValue in newValue }
            .sensoryFeedback(.selection, trigger: currency)
            .task(id: currency) {
                // La llave Pix se carga por separado para no depender de Bre-B.
                guard currency == .brl else { return }
                await loadPix()
                // Mientras la solicitud está en revisión, se consulta cada 10 s para mostrar la llave apenas el admin la asigne.
                while !Task.isCancelled, pix?.status == .requested {
                    try? await Task.sleep(for: .seconds(10))
                    guard !Task.isCancelled else { break }
                    await loadPix()
                }
            }
            .sensoryFeedback(.success, trigger: createdCount)
            .sensoryFeedback(.success, trigger: deletedCount)
            .sheet(isPresented: $showKYCSheet) {
                KYCFlowSheet()
            }
            .confirmationDialog(
                "¿Generar una nueva llave Bre-B?",
                isPresented: $showRegenerateConfirm,
                titleVisibility: .visible
            ) {
                Button("Generar nueva llave") {
                    Task { await regenerateKey() }
                }
            } message: {
                Text("El sistema te asignará automáticamente una nueva llave genérica Bre-B y tu llave actual quedará desactivada. Se confirmará con Face ID.")
            }
            .confirmationDialog(
                "¿Eliminar tu llave Bre-B?",
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button("Eliminar llave", role: .destructive) {
                    Task { await deleteKey() }
                }
            } message: {
                Text("Ya no podrás recibir dinero por Bre-B hasta que generes una nueva llave automática. Se confirmará con Face ID.")
            }
        }
    }

    // MARK: Llave existente

    private func keyContent(_ key: BrebKey) -> some View {
        VStack(spacing: 20) {
            VStack(spacing: 8) {
                Text("Tu llave Bre-B")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                Text(verbatim: key.alias)
                    .font(Theme.font(34, weight: .extrabold, relativeTo: .largeTitle))
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
                    .textSelection(.enabled)
                    .accessibilityLabel(Text("Llave \(key.alias)"))
                Text(verbatim: key.holderName)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                if key.status != .active {
                    StatusBadge(
                        text: key.status == .pending ? "Activándose" : "Bloqueada",
                        color: key.status == .pending ? Theme.warning : Theme.negative,
                        systemImage: key.status == .pending ? "clock.fill" : "lock.fill"
                    )
                }
            }
            .padding(.top, 12)

            if let image = QRCodeGenerator.image(for: key.alias) {
                Image(uiImage: image)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .frame(width: 220, height: 220)
                    .padding(18)
                    .background(.white, in: .rect(cornerRadius: 24))
                    .padding(10)
                    .glassEffect(.regular, in: .rect(cornerRadius: 32))
                    .accessibilityLabel(Text("Código QR de tu llave Bre-B"))
            }

            GlassEffectContainer(spacing: 12) {
                HStack(spacing: 12) {
                    Button {
                        UIPasteboard.general.string = key.alias
                        copied = true
                        Task {
                            try? await Task.sleep(for: .seconds(2))
                            copied = false
                        }
                    } label: {
                        Label(copied ? LocalizedStringKey("¡Copiada!") : LocalizedStringKey("Copiar"), systemImage: copied ? "checkmark" : "doc.on.doc")
                            .contentTransition(.symbolEffect(.replace))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 6)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)

                    ShareLink(
                        item: key.alias,
                        subject: Text("Mi llave Bre-B"),
                        message: Text("Envíame dinero por Bre-B a mi llave \(key.alias) (Neo).")
                    ) {
                        Label("Compartir", systemImage: "square.and.arrow.up")
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 6)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                }
            }

            HStack(spacing: 12) {
                Button {
                    errorMessage = nil
                    showRegenerateConfirm = true
                } label: {
                    HStack(spacing: 6) {
                        if isChanging {
                            ProgressView()
                                .controlSize(.small)
                        } else {
                            Image(systemName: "arrow.triangle.2.circlepath")
                        }
                        Text(isChanging ? "Generando…" : "Nueva llave")
                    }
                    .font(.subheadline.weight(.medium))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                }
                .buttonStyle(.glass)
                .disabled(isChanging || isDeleting)

                Button(role: .destructive) {
                    showDeleteConfirm = true
                } label: {
                    HStack(spacing: 6) {
                        if isDeleting {
                            ProgressView()
                                .controlSize(.small)
                        } else {
                            Image(systemName: "trash")
                        }
                        Text(isDeleting ? "Eliminando…" : "Eliminar")
                    }
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Theme.negative)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                }
                .buttonStyle(.glass)
                .disabled(isDeleting || isChanging)
            }

            GlassCard {
                VStack(alignment: .leading, spacing: 10) {
                    Label("Recibe desde cualquier banco o billetera conectada a Bre-B.", systemImage: "building.columns")
                    Label("El dinero llega a tu bolsillo COP en segundos, 24/7.", systemImage: "bolt.fill")
                    Label("Comparte solo tu llave: nunca pidas claves ni códigos.", systemImage: "hand.raised.fill")
                }
                .font(.subheadline)
                .symbolRenderingMode(.hierarchical)
            }
        }
    }

    // MARK: Generar llave automática por el sistema

    private var createContent: some View {
        VStack(spacing: 20) {
            if didDeleteKey {
                GlassCard {
                    HStack(spacing: 12) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.title3)
                            .foregroundStyle(Theme.spruce)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Llave Bre-B eliminada")
                                .font(.subheadline.weight(.semibold))
                            Text("Genera una nueva llave automática abajo o cierra esta ventana.")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        Spacer(minLength: 4)
                        Button("Cerrar") {
                            dismiss()
                        }
                        .font(.caption.weight(.semibold))
                        .buttonStyle(.bordered)
                        .tint(Theme.spruce)
                    }
                }
                .padding(.top, 8)
            }

            Image(systemName: "key.viewfinder")
                .font(.system(size: 68, weight: .light))
                .foregroundStyle(Theme.spruce)
                .padding(.top, didDeleteKey ? 4 : 24)

            Text("Genera tu llave Bre-B")
                .font(Theme.font(28, weight: .extrabold, relativeTo: .title))

            Text("El sistema te asignará automáticamente una llave única Bre-B para que recibas pesos desde cualquier banco o billetera al instante, 24/7.")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)

            GlassCard {
                VStack(alignment: .leading, spacing: 12) {
                    Label("Asignación automática e inmediata por el sistema.", systemImage: "checkmark.seal.fill")
                    Label("Recibe dinero 24/7 desde cualquier banco sin costo.", systemImage: "bolt.fill")
                    Label("Incluye código QR listo para copiar o compartir.", systemImage: "qrcode")
                }
                .font(.subheadline)
                .symbolRenderingMode(.hierarchical)
            }

            PrimaryButton(title: "Generar mi llave Bre-B", systemImage: "faceid", isLoading: isCreating) {
                Task { await createKey() }
            }
            .disabled(isCreating)

            Label("Te pediremos Face ID para firmar esta operación.", systemImage: "lock.fill")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }

    private var kycRequired: some View {
        ContentUnavailableView {
            Label("Verifica tu identidad", systemImage: "person.badge.shield.checkmark")
        } description: {
            Text("Para recibir dinero necesitamos verificar tu identidad.")
        } actions: {
            PrimaryButton(title: "Verificar identidad", systemImage: "person.badge.shield.checkmark.fill") {
                showKYCSheet = true
            }
            .frame(maxWidth: 260)
        }
        .padding(.top, 40)
    }

    // MARK: Pix (BRL)

    @ViewBuilder
    private var pixContent: some View {
        if pix == nil {
            ProgressView("Cargando tu llave Pix…")
                .padding(.top, 80)
        } else if let pix, pix.status == .active, let key = pix.key {
            pixActive(pix, key: key)
        } else if !app.isKYCApproved {
            kycRequired
        } else if let pix, pix.status == .requested {
            pixRequested(pix)
        } else {
            pixRequest(rejected: pix?.status == .rejected ? pix : nil)
        }
    }

    private func pixActive(_ pix: PixKeyInfo, key: String) -> some View {
        VStack(spacing: 20) {
            VStack(spacing: 8) {
                Text("Tu llave Pix")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                Text(verbatim: key)
                    .font(Theme.font(30, weight: .extrabold, relativeTo: .largeTitle))
                    .minimumScaleFactor(0.4)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .textSelection(.enabled)
                    .accessibilityLabel(Text("Llave Pix \(key)"))
                if let label = pix.keyTypeLabel {
                    StatusBadge(text: LocalizedStringKey(label), color: Theme.blueSolid, systemImage: "key.fill")
                }
                if let holder = pix.holderName, !holder.isEmpty {
                    Text(verbatim: holder)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                if let bank = pix.bankName, !bank.isEmpty {
                    Text(verbatim: bank)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .padding(.top, 12)

            GlassEffectContainer(spacing: 12) {
                HStack(spacing: 12) {
                    Button {
                        UIPasteboard.general.string = key
                        pixCopied = true
                        Task {
                            try? await Task.sleep(for: .seconds(2))
                            pixCopied = false
                        }
                    } label: {
                        Label(pixCopied ? LocalizedStringKey("¡Copiada!") : LocalizedStringKey("Copiar"), systemImage: pixCopied ? "checkmark" : "doc.on.doc")
                            .contentTransition(.symbolEffect(.replace))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 6)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)

                    ShareLink(
                        item: key,
                        subject: Text("Mi llave Pix"),
                        message: Text("Envíame reales por Pix a la llave \(key) (Neo).")
                    ) {
                        Label("Compartir", systemImage: "square.and.arrow.up")
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 6)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                }
            }

            GlassCard {
                VStack(alignment: .leading, spacing: 10) {
                    Label("Recibe reales (BRL) desde cualquier banco de Brasil por Pix.", systemImage: "building.columns")
                    Label("Todo lo que llegue se convierte automáticamente a pesos (COP) y entra a tu cuenta.", systemImage: "arrow.left.arrow.right")
                    Label("Comparte solo tu llave: nunca pidas claves ni códigos.", systemImage: "hand.raised.fill")
                }
                .font(.subheadline)
                .symbolRenderingMode(.hierarchical)
            }
        }
    }

    private func pixRequested(_ pix: PixKeyInfo) -> some View {
        VStack(spacing: 20) {
            Image(systemName: "clock.badge.checkmark")
                .font(.system(size: 64, weight: .light))
                .foregroundStyle(Theme.blueSolid)
                .padding(.top, 24)
            Text("Solicitud enviada")
                .font(Theme.font(28, weight: .extrabold, relativeTo: .title))
            Text("Nuestro equipo está asignando tu llave Pix. Aparecerá aquí en cuanto esté lista.")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            if let requestedAt = pix.requestedAt {
                Text("Solicitada el \(requestedAt.formatted(date: .abbreviated, time: .shortened))")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Button {
                Task { await loadPix() }
            } label: {
                Label("Actualizar", systemImage: "arrow.clockwise")
                    .font(.subheadline.weight(.medium))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
            }
            .buttonStyle(.glass)
        }
    }

    private func pixRequest(rejected: PixKeyInfo?) -> some View {
        VStack(spacing: 20) {
            if let rejected {
                GlassCard {
                    VStack(alignment: .leading, spacing: 4) {
                        Label("Tu solicitud anterior no fue aprobada", systemImage: "exclamationmark.circle.fill")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Theme.negative)
                        if let reason = rejected.rejectionReason, !reason.isEmpty {
                            Text(verbatim: reason)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.top, 8)
            }

            Image(systemName: "brazilianrealsign.circle")
                .font(.system(size: 68, weight: .light))
                .foregroundStyle(Theme.blueSolid)
                .padding(.top, rejected == nil ? 24 : 4)

            Text("Recibe reales con Pix")
                .font(Theme.font(28, weight: .extrabold, relativeTo: .title))

            Text("Solicita tu llave Pix y te la asignamos. Todo lo que recibas en reales se convierte automáticamente a pesos (COP).")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)

            GlassCard {
                VStack(alignment: .leading, spacing: 12) {
                    Label("Nuestro equipo revisa y asigna tu llave.", systemImage: "checkmark.seal.fill")
                    Label("Recibe desde cualquier banco de Brasil.", systemImage: "bolt.fill")
                    Label("Conversión automática BRL → COP con la tasa del día.", systemImage: "arrow.left.arrow.right")
                }
                .font(.subheadline)
                .symbolRenderingMode(.hierarchical)
            }

            PrimaryButton(title: "Solicitar llave Pix", systemImage: "paperplane.fill", isLoading: isRequestingPix) {
                Task { await requestPix() }
            }
            .disabled(isRequestingPix)
        }
    }

    private func loadPix() async {
        do {
            let latest = try await app.api.pixKey()
            withAnimation(.snappy) { pix = latest }
        } catch {
            if pix == nil { pix = .none }
            if currency == .brl { errorMessage = error.userMessage }
        }
    }

    private func requestPix() async {
        isRequestingPix = true
        errorMessage = nil
        defer { isRequestingPix = false }
        do {
            let result = try await app.api.requestPixKey()
            withAnimation(.snappy) { pix = result }
            createdCount += 1
            // Reinicia la consulta periódica mientras espera la asignación.
            Task {
                while pix?.status == .requested, currency == .brl {
                    try? await Task.sleep(for: .seconds(10))
                    await loadPix()
                }
            }
        } catch {
            errorMessage = error.userMessage
        }
    }

    private func createKey() async {
        isCreating = true
        errorMessage = nil
        defer { isCreating = false }
        do {
            let key = try await app.api.createBrebKey()
            withAnimation(.snappy) {
                didDeleteKey = false
                store.brebKey = key
            }
            createdCount += 1
        } catch APIError.biometricCancelled {
            // El usuario canceló Face ID voluntariamente.
        } catch {
            errorMessage = error.userMessage
        }
    }

    private func regenerateKey() async {
        isChanging = true
        errorMessage = nil
        defer { isChanging = false }
        do {
            let key = try await app.api.changeBrebKey()
            withAnimation(.snappy) {
                didDeleteKey = false
                store.brebKey = key
            }
            createdCount += 1
        } catch APIError.biometricCancelled {
            // El usuario canceló Face ID voluntariamente.
        } catch {
            errorMessage = error.userMessage
        }
    }

    private func deleteKey() async {
        isDeleting = true
        errorMessage = nil
        defer { isDeleting = false }
        do {
            try await app.api.deleteBrebKey()
            withAnimation(.snappy) {
                store.clearBrebKey()
                didDeleteKey = true
            }
            deletedCount += 1
        } catch APIError.biometricCancelled {
            // El usuario canceló Face ID voluntariamente.
        } catch {
            errorMessage = error.userMessage
        }
    }
}

#Preview("Recibir") {
    ReceiveView()
        .appEnvironment(.preview())
}
