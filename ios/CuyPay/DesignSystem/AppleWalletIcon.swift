import SwiftUI

/// Icono estilo Apple Wallet (cuadro oscuro con tarjetas de colores apiladas y bolsillo),
/// dibujado en SwiftUI para no depender de imágenes.
struct AppleWalletIcon: View {
    var size: CGFloat = 44

    private let stripes: [Color] = [
        Color(red: 0.20, green: 0.62, blue: 0.93),  // azul
        Color(red: 0.99, green: 0.74, blue: 0.20),  // amarillo
        Color(red: 0.25, green: 0.78, blue: 0.42),  // verde
        Color(red: 0.97, green: 0.38, blue: 0.29),  // rojo
    ]

    var body: some View {
        let corner = size * 0.225
        let inset = size * 0.16
        let cardWidth = size - inset * 2
        let stripeHeight = size * 0.20
        let step = size * 0.105

        ZStack(alignment: .top) {
            RoundedRectangle(cornerRadius: corner, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: [Color(white: 0.16), Color.black],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )

            ZStack(alignment: .top) {
                ForEach(Array(stripes.enumerated()), id: \.offset) { index, color in
                    RoundedRectangle(cornerRadius: size * 0.05, style: .continuous)
                        .fill(color)
                        .frame(width: cardWidth, height: stripeHeight)
                        .offset(y: CGFloat(index) * step)
                }

                // Bolsillo
                UnevenRoundedRectangle(
                    topLeadingRadius: size * 0.02,
                    bottomLeadingRadius: size * 0.06,
                    bottomTrailingRadius: size * 0.06,
                    topTrailingRadius: size * 0.02,
                    style: .continuous
                )
                .fill(Color(white: 0.86))
                .frame(width: cardWidth, height: size * 0.30)
                .overlay(alignment: .top) {
                    Capsule()
                        .fill(Color(white: 0.70))
                        .frame(width: cardWidth * 0.55, height: size * 0.035)
                        .offset(y: -size * 0.017)
                }
                .offset(y: CGFloat(stripes.count) * step + size * 0.03)
            }
            .padding(.top, size * 0.17)
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

#Preview {
    HStack(spacing: 20) {
        AppleWalletIcon(size: 28)
        AppleWalletIcon(size: 44)
        AppleWalletIcon(size: 72)
    }
    .padding()
}
