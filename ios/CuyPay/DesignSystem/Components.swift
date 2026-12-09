import SwiftUI

// MARK: - Logo

/// Alias semántico de marca para `CuyPayLogo`.
typealias NeoLogo = CuyPayLogo

/// Wordmark **"neo"** en Plus Jakarta Sans ExtraBold junto al isotipo bicolor (`#2B3BFF` + `#FF6A3D`).
struct CuyPayLogo: View {
    var size: CGFloat = 20
    var color: Color = Theme.ink
    /// Si se pasa un color, el isotipo se renderiza monocromático; si es `nil`, usa el bicolor oficial.
    var markColor: Color? = nil
    /// Permite personalizar el semicírculo izquierdo (p. ej. `.white` sobre tarjeta azul oscura).
    var leftMarkColor: Color? = nil
    /// Permite personalizar el semicírculo derecho (por defecto `#FF6A3D`).
    var rightMarkColor: Color? = nil

    var body: some View {
        HStack(spacing: size * 0.34) {
            NeoIsotype(
                monochromeColor: markColor,
                leftColor: leftMarkColor,
                rightColor: rightMarkColor
            )
            .frame(width: size * 1.15, height: size * 1.15)
            Text(verbatim: "neo")
                .font(Theme.fixedFont(size * 1.14, weight: .extrabold))
                .tracking(-size * 0.03)
                .foregroundStyle(color)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: "Neo"))
    }
}

// MARK: - Avatar

/// Avatar con iniciales y color de marca Neo (sólido `#2B3BFF` para el usuario principal o degradado determinístico).
struct AvatarView: View {
    let initials: String
    var size: CGFloat = 44
    var seed: String = ""
    var solidBlue: Bool = false

    private var gradient: LinearGradient {
        if solidBlue {
            return LinearGradient(colors: [Theme.blueSolid, Theme.blueSolid], startPoint: .topLeading, endPoint: .bottomTrailing)
        }
        let palettes: [[Color]] = [
            [Theme.blueSolid, Theme.inkDeepSolid],
            [Theme.orangeSolid, Color(red: 217 / 255, green: 68 / 255, blue: 30 / 255)],
            [Color(red: 91 / 255, green: 107 / 255, blue: 255 / 255), Theme.blueSolid],
            [Color(red: 20 / 255, green: 30 / 255, blue: 82 / 255), Theme.blueSolid],
            [Color(red: 255 / 255, green: 138 / 255, blue: 101 / 255), Theme.orangeSolid],
        ]
        let key = seed.isEmpty ? initials : seed
        let index = key.unicodeScalars.reduce(0) { $0 &+ Int($1.value) } % palettes.count
        return LinearGradient(colors: palettes[index], startPoint: .topLeading, endPoint: .bottomTrailing)
    }

    var body: some View {
        Text(verbatim: initials.isEmpty ? "?" : initials)
            .font(Theme.fixedFont(size * 0.36, weight: .bold))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(gradient, in: .circle)
            .overlay(Circle().stroke(.white.opacity(solidBlue ? 0.9 : 0.6), lineWidth: solidBlue ? 2 : 1.5))
            .accessibilityHidden(true)
    }
}

// MARK: - Botón circular de vidrio

struct GlassCircleButton: View {
    let systemImage: String
    let accessibilityLabel: LocalizedStringKey
    var size: CGFloat = 44
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemImage)
                .font(.system(size: size * 0.4, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .frame(width: size, height: size)
                .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .circle)
        .accessibilityLabel(Text(accessibilityLabel))
    }
}

// MARK: - Tarjeta de vidrio

struct GlassCard<Content: View>: View {
    var cornerRadius: CGFloat = Theme.cardRadius
    var padding: CGFloat = 16
    var tint: Color? = nil
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .glassEffect(.regular.tint(tint), in: .rect(cornerRadius: cornerRadius))
    }
}

// MARK: - Badge de estado

struct StatusBadge: View {
    let text: LocalizedStringKey
    let color: Color
    var systemImage: String? = nil

    var body: some View {
        HStack(spacing: 4) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.caption2.weight(.bold))
            }
            Text(text)
                .font(Theme.font(12, weight: .semibold, relativeTo: .caption))
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .foregroundStyle(color)
        .background(color.opacity(0.14), in: .capsule)
    }
}

extension BeneficiaryStatus {
    var badgeText: LocalizedStringKey {
        switch self {
        case .active: "Activo"
        case .pendingReview: "En revisión"
        case .rejected: "Rechazado"
        case .unknown: "Desconocido"
        }
    }

    var badgeColor: Color {
        switch self {
        case .active: Theme.positive
        case .pendingReview: Theme.warning
        case .rejected: Theme.negative
        case .unknown: .secondary
        }
    }

    var badgeIcon: String {
        switch self {
        case .active: "checkmark.seal.fill"
        case .pendingReview: "clock.fill"
        case .rejected: "xmark.octagon.fill"
        case .unknown: "questionmark.circle"
        }
    }
}

extension KYCStatus {
    var badgeText: LocalizedStringKey {
        switch self {
        case .notStarted: "Sin verificar"
        case .pending: "En revisión"
        case .approved: "Verificado"
        case .rejected: "No aprobado"
        case .retry: "Requiere corrección"
        case .unknown: "Desconocido"
        }
    }

    var badgeColor: Color {
        switch self {
        case .approved: Theme.positive
        case .pending, .retry: Theme.warning
        case .rejected: Theme.negative
        case .notStarted, .unknown: .secondary
        }
    }
}

// MARK: - Botón principal

/// Botón principal de marca (vidrio prominente con azul eléctrico Neo `#2B3BFF` y texto blanco).
struct PrimaryButton: View {
    let title: LocalizedStringKey
    var systemImage: String? = nil
    var isLoading: Bool = false
    var isEnabled: Bool = true
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if isLoading {
                    ProgressView()
                        .tint(.white)
                } else if let systemImage {
                    Image(systemName: systemImage)
                }
                Text(title)
                    .font(Theme.font(16, weight: .bold, relativeTo: .body))
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 6)
            .foregroundStyle(.white)
        }
        .buttonStyle(.glassProminent)
        .tint(Theme.blueSolid)
        .controlSize(.large)
        .buttonBorderShape(.capsule)
        .disabled(!isEnabled || isLoading)
    }
}

/// Botón secundario de vidrio.
struct SecondaryButton: View {
    let title: LocalizedStringKey
    var systemImage: String? = nil
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label {
                Text(title)
                    .font(Theme.font(15, weight: .semibold, relativeTo: .body))
            } icon: {
                if let systemImage { Image(systemName: systemImage) }
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 6)
        }
        .buttonStyle(.glass)
        .controlSize(.large)
        .buttonBorderShape(.capsule)
    }
}

// MARK: - Fila clave/valor

struct DetailRow: View {
    let title: LocalizedStringKey
    let value: String
    var systemImage: String? = nil
    var emphasized: Bool = false

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.footnote.weight(.bold))
                    .foregroundStyle(Theme.blue)
                    .frame(width: 20)
            }
            Text(title)
                .foregroundStyle(emphasized ? .primary : .secondary)
            Spacer(minLength: 12)
            Text(verbatim: value)
                .font(Theme.font(15, weight: emphasized ? .bold : .semibold, relativeTo: .subheadline))
                .multilineTextAlignment(.trailing)
                .monospacedDigit()
        }
        .font(Theme.font(15, weight: .regular, relativeTo: .subheadline))
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Mensaje de error

struct ErrorBanner: View {
    let message: String

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(Theme.negative)
            Text(verbatim: message)
                .font(Theme.font(13, weight: .medium, relativeTo: .footnote))
                .foregroundStyle(.primary)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(12)
        .glassEffect(.regular.tint(Theme.negative.opacity(0.12)), in: .rect(cornerRadius: 16))
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Bandera + moneda

struct CurrencyChip: View {
    let currency: Currency

    var body: some View {
        HStack(spacing: 6) {
            Text(verbatim: currency.flag)
            Text(verbatim: currency.code)
                .font(Theme.font(14, weight: .semibold, relativeTo: .subheadline))
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .glassEffect(.regular, in: .capsule)
        .accessibilityLabel(Text(verbatim: currency.displayName))
    }
}

#Preview("Componentes") {
    ZStack {
        BrandBackground()
        VStack(spacing: 16) {
            NeoLogo(size: 24)
            HStack {
                AvatarView(initials: "AG")
                GlassCircleButton(systemImage: "bell", accessibilityLabel: "Notificaciones") {}
                StatusBadge(text: "Activo", color: Theme.positive, systemImage: "checkmark.seal.fill")
            }
            GlassCard {
                DetailRow(title: "Costo de envío", value: "$ 0", systemImage: "minus")
            }
            PrimaryButton(title: "Enviar dinero ahora") {}
            SecondaryButton(title: "Más tarde") {}
            ErrorBanner(message: "No tienes saldo suficiente para esta operación.")
        }
        .padding()
    }
}

// MARK: - Botón cerrar (toolbar)

struct CloseToolbarButton: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "xmark")
        }
        .accessibilityLabel(Text("Cerrar"))
    }
}

// MARK: - Ventana modal de confirmación bancaria

struct BankingConfirmationSheet: View {
    let icon: String
    var tint: Color = Theme.negative
    let title: LocalizedStringKey
    let message: LocalizedStringKey
    let confirmTitle: LocalizedStringKey
    var cancelTitle: LocalizedStringKey = "Cancelar"
    let onConfirm: () async -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var colorScheme
    @State private var isWorking = false
    @State private var contentHeight: CGFloat = 320
    @State private var bottomInset: CGFloat = 34

    private var sheetBackground: Color {
        colorScheme == .dark ? Theme.inkSurface : Color(.systemBackground)
    }

    private var cancelBackground: Color {
        Theme.ink.opacity(colorScheme == .dark ? 0.12 : 0.06)
    }

    private var resolvedDetentHeight: CGFloat {
        max(310, min(560, ceil(contentHeight + max(bottomInset, 12))))
    }

    var body: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .center) {
                    ZStack {
                        RoundedRectangle(cornerRadius: 15, style: .continuous)
                            .fill(tint.opacity(colorScheme == .dark ? 0.22 : 0.10))
                        RoundedRectangle(cornerRadius: 15, style: .continuous)
                            .stroke(tint.opacity(0.18), lineWidth: 1)
                        Image(systemName: icon)
                            .font(.system(size: 20, weight: .semibold))
                            .foregroundStyle(tint)
                    }
                    .frame(width: 48, height: 48)

                    Spacer()

                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(.secondary)
                            .frame(width: 34, height: 34)
                            .background(cancelBackground, in: .circle)
                    }
                    .buttonStyle(.plain)
                    .disabled(isWorking)
                    .accessibilityLabel(Text("Cerrar"))
                }

                Text(title)
                    .font(Theme.font(21, weight: .bold, relativeTo: .title3))
                    .foregroundStyle(Theme.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 16)

                Text(message)
                    .font(Theme.font(14.5, weight: .regular, relativeTo: .subheadline))
                    .foregroundStyle(.secondary)
                    .lineSpacing(3)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)

                VStack(spacing: 10) {
                    Button {
                        Task {
                            isWorking = true
                            await onConfirm()
                            isWorking = false
                            dismiss()
                        }
                    } label: {
                        HStack(spacing: 8) {
                            if isWorking {
                                ProgressView()
                                    .tint(.white)
                            }
                            Text(confirmTitle)
                                .font(Theme.font(15.5, weight: .bold, relativeTo: .body))
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 52)
                        .foregroundStyle(.white)
                        .background(tint.opacity(isWorking ? 0.8 : 1.0), in: .capsule)
                    }
                    .buttonStyle(.plain)
                    .disabled(isWorking)

                    Button {
                        dismiss()
                    } label: {
                        Text(cancelTitle)
                            .font(Theme.font(15, weight: .semibold, relativeTo: .body))
                            .frame(maxWidth: .infinity)
                            .frame(height: 50)
                            .foregroundStyle(Theme.ink)
                            .background(cancelBackground, in: .capsule)
                    }
                    .buttonStyle(.plain)
                    .disabled(isWorking)
                }
                .padding(.top, 22)
            }
            .padding(.horizontal, 24)
            .padding(.top, 26)
            .padding(.bottom, 10)
            .fixedSize(horizontal: false, vertical: true)
            .onGeometryChange(for: CGFloat.self) { proxy in
                proxy.size.height
            } action: { newHeight in
                if newHeight > 100 && abs(newHeight - contentHeight) > 2 {
                    contentHeight = newHeight
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.safeAreaInsets.bottom
        } action: { newInset in
            if abs(newInset - bottomInset) > 2 {
                bottomInset = newInset
            }
        }
        .presentationDetents([.height(resolvedDetentHeight)])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(32)
        .presentationBackground(sheetBackground)
        .interactiveDismissDisabled(isWorking)
    }
}
