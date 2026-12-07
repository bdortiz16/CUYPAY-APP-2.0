import SwiftUI
import UIKit

/// Colores, tipografía y medidas de marca **neo**.
/// Paleta oficial: Azul `#2B3BFF`, Naranja `#FF6A3D`, Tinta `#0B1238` (ver `docs/BRAND.md`).
/// Tipografía: Plus Jakarta Sans + JetBrains Mono.
enum Theme {
    // MARK: Paleta Neo

    /// Azul eléctrico `#2B3BFF` (adapta a `#7B8AFF` en modo oscuro para mantener contraste).
    static let blue = Color("BrandSpruce")
    /// Azul eléctrico fijo `#2B3BFF` en ambos modos: botones principales con texto blanco.
    static let blueSolid = Color(red: 43 / 255, green: 59 / 255, blue: 255 / 255)
    /// Azul luminoso `#8FA0FF` para destellos y detalles suaves.
    static let blueSoft = Color("BrandSlate")
    /// Naranja vibrante `#FF6A3D` — acento de energía y marca.
    static let orange = Color("BrandCoral")
    /// Naranja fijo `#FF6A3D` en ambos modos.
    static let orangeSolid = Color(red: 255 / 255, green: 106 / 255, blue: 61 / 255)
    /// Tinta profunda `#0B1238` — color principal oscuro (fondos profundos, tarjetas, lanzamiento).
    static let inkDeep = Color("BrandOnyx")
    /// Tinta fija `#0B1238` en ambos modos.
    static let inkDeepSolid = Color(red: 11 / 255, green: 18 / 255, blue: 56 / 255)
    /// Superficie tinta elevada `#141E52` — tarjetas y degradados en modo oscuro.
    static let inkSurface = Color("BrandJetBlack")
    /// Bruma índigo `#EEF1FA` (claro) / `#101947` (oscuro) para lienzos de fondo.
    static let canvas = Color("BrandMist")
    /// Texto principal adaptativo: Tinta `#0B1238` en claro / blanco en oscuro.
    static let ink = Color("BrandInk")

    // MARK: Alias de compatibilidad (todos mapeados a la paleta Neo)

    static var onyx: Color { inkDeep }
    static var jetBlack: Color { inkSurface }
    static var spruce: Color { blue }
    static var spruceSolid: Color { blueSolid }
    static var slate: Color { blueSoft }
    static var coral: Color { orange }
    static var mist: Color { canvas }

    // MARK: Semánticos (coherentes con Neo, sin el verde/negro anterior)

    /// Estados positivos y acreditaciones: azul eléctrico Neo (`#2B3BFF` / `#7B8AFF` en oscuro).
    static let positive = Color("BrandSpruce")
    /// Rojo carmesí para errores, rechazos y débitos de alerta.
    static let negative = Color(red: 225 / 255, green: 29 / 255, blue: 72 / 255)
    /// Naranja Neo para alertas preventivas y estados en revisión.
    static let warning = Color(red: 255 / 255, green: 106 / 255, blue: 61 / 255)

    // MARK: Tipografía (Plus Jakarta Sans + JetBrains Mono)

    enum FontWeight {
        case regular, medium, semibold, bold, extrabold

        var jakartaName: String {
            switch self {
            case .regular: "PlusJakartaSans-Regular"
            case .medium: "PlusJakartaSans-Medium"
            case .semibold: "PlusJakartaSans-SemiBold"
            case .bold: "PlusJakartaSans-Bold"
            case .extrabold: "PlusJakartaSans-ExtraBold"
            }
        }

        var monoName: String {
            switch self {
            case .regular: "JetBrainsMono-Regular"
            case .medium: "JetBrainsMono-Medium"
            case .semibold: "JetBrainsMono-SemiBold"
            case .bold, .extrabold: "JetBrainsMono-Bold"
            }
        }
    }

    static func font(_ size: CGFloat, weight: FontWeight = .regular, relativeTo textStyle: Font.TextStyle = .body) -> Font {
        .custom(weight.jakartaName, size: size, relativeTo: textStyle)
    }

    static func fixedFont(_ size: CGFloat, weight: FontWeight = .regular) -> Font {
        .custom(weight.jakartaName, fixedSize: size)
    }

    static func mono(_ size: CGFloat, weight: FontWeight = .medium, relativeTo textStyle: Font.TextStyle = .body) -> Font {
        .custom(weight.monoName, size: size, relativeTo: textStyle)
    }

    static func fixedMono(_ size: CGFloat, weight: FontWeight = .medium) -> Font {
        .custom(weight.monoName, fixedSize: size)
    }

    static let bodyFont: Font = font(16, weight: .regular, relativeTo: .body)

    /// Configura las barras nativas de UIKit con Plus Jakarta Sans y tinta Neo.
    @MainActor
    static func configureAppearance() {
        let inkUIColor = UIColor(named: "BrandInk") ?? UIColor(red: 11 / 255, green: 18 / 255, blue: 56 / 255, alpha: 1)
        let titleFont = UIFont(name: FontWeight.bold.jakartaName, size: 17) ?? .systemFont(ofSize: 17, weight: .bold)
        let largeTitleFont = UIFont(name: FontWeight.extrabold.jakartaName, size: 32) ?? .systemFont(ofSize: 32, weight: .heavy)

        let navAppearance = UINavigationBarAppearance()
        navAppearance.configureWithDefaultBackground()
        navAppearance.titleTextAttributes = [.font: titleFont, .foregroundColor: inkUIColor]
        navAppearance.largeTitleTextAttributes = [.font: largeTitleFont, .foregroundColor: inkUIColor]

        UINavigationBar.appearance().standardAppearance = navAppearance
        UINavigationBar.appearance().scrollEdgeAppearance = navAppearance
        UINavigationBar.appearance().compactAppearance = navAppearance
    }

    // MARK: Medidas

    static let cardRadius: CGFloat = 28
    static let sheetRadius: CGFloat = 34
    static let horizontalPadding: CGFloat = 16
}

extension ShapeStyle where Self == Color {
    static var neoBlue: Color { Theme.blue }
    static var neoOrange: Color { Theme.orange }
    static var neoInk: Color { Theme.ink }
    static var neoInkDeep: Color { Theme.inkDeep }

    // Alias de compatibilidad
    static var cuySpruce: Color { Theme.blue }
    static var cuyCoral: Color { Theme.orange }
    static var cuyOnyx: Color { Theme.inkDeep }
    static var cuyInk: Color { Theme.ink }
}
