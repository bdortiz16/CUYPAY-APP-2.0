import SwiftUI

/// Fondo esmerilado **neo**:
/// - Claro: blanco → bruma índigo (`#EEF1FA`) con destellos azul `#2B3BFF`, azul suave `#8FA0FF` y naranja `#FF6A3D`.
/// - Oscuro: tinta profunda (`#141E52` → `#0B1238`) con resplandores eléctrico y naranja.
struct BrandBackground: View {
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        ZStack {
            LinearGradient(
                colors: colorScheme == .dark
                    ? [Theme.inkSurface, Theme.inkDeep]
                    : [Color.white, Theme.canvas],
                startPoint: .top,
                endPoint: .bottom
            )

            GeometryReader { proxy in
                let size = proxy.size
                ZStack {
                    Circle()
                        .fill(Theme.blueSolid.opacity(colorScheme == .dark ? 0.34 : 0.16))
                        .frame(width: size.width * 0.92)
                        .offset(x: -size.width * 0.36, y: -size.height * 0.30)
                    Circle()
                        .fill(Theme.blueSoft.opacity(colorScheme == .dark ? 0.14 : 0.34))
                        .frame(width: size.width * 0.80)
                        .offset(x: size.width * 0.42, y: -size.height * 0.04)
                    Circle()
                        .fill(Theme.orangeSolid.opacity(colorScheme == .dark ? 0.16 : 0.14))
                        .frame(width: size.width * 0.95)
                        .offset(x: size.width * 0.12, y: size.height * 0.44)
                }
                .frame(width: size.width, height: size.height)
                .blur(radius: 76)
            }
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}

#Preview {
    BrandBackground()
}
