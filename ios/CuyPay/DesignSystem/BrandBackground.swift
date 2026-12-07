import SwiftUI

/// Fondo limpio **neo**:
/// - Claro: lienzo aireado lavanda-blanco (`#F1F3FC` → `#F7F8FD`) con resplandores muy sutiles en azul `#2B3BFF`
///   para destacar las tarjetas blancas puras, fiel al diseño Neo.
/// - Oscuro: tinta profunda (`#141E52` → `#0B1238`) con destellos azul y naranja.
struct BrandBackground: View {
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        ZStack {
            LinearGradient(
                colors: colorScheme == .dark
                    ? [Theme.inkSurface, Theme.inkDeep]
                    : [Color(red: 237 / 255, green: 240 / 255, blue: 253 / 255), Color(red: 247 / 255, green: 248 / 255, blue: 253 / 255)],
                startPoint: .top,
                endPoint: .bottom
            )

            GeometryReader { proxy in
                let size = proxy.size
                ZStack {
                    Circle()
                        .fill(Theme.blueSolid.opacity(colorScheme == .dark ? 0.30 : 0.08))
                        .frame(width: size.width * 0.95)
                        .offset(x: -size.width * 0.30, y: -size.height * 0.36)
                    Circle()
                        .fill(Theme.blueSoft.opacity(colorScheme == .dark ? 0.12 : 0.14))
                        .frame(width: size.width * 0.80)
                        .offset(x: size.width * 0.38, y: -size.height * 0.10)
                    Circle()
                        .fill(Theme.orangeSolid.opacity(colorScheme == .dark ? 0.12 : 0.04))
                        .frame(width: size.width * 0.85)
                        .offset(x: size.width * 0.20, y: size.height * 0.45)
                }
                .frame(width: size.width, height: size.height)
                .blur(radius: 84)
            }
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}

#Preview {
    BrandBackground()
}
