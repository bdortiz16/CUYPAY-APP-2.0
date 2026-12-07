import SwiftUI

/// Semicírculo izquierdo del isotipo **neo** (azul `#2B3BFF`, desplazado hacia arriba).
/// Trazado con curvas Bézier cúbicas exactas (`k = 0.5522847498`) para evitar cualquier ambigüedad de `clockwise`.
struct NeoLeftSemicircle: Shape {
    func path(in rect: CGRect) -> Path {
        let side = min(rect.width, rect.height)
        let origin = CGPoint(x: rect.midX - side / 2, y: rect.midY - side / 2)
        func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: origin.x + x * side, y: origin.y + y * side)
        }
        let cx: CGFloat = 0.46
        let cy: CGFloat = 0.43
        let r: CGFloat = 0.42
        let k: CGFloat = r * 0.5522847498

        var p = Path()
        p.move(to: pt(cx, cy - r))
        p.addCurve(to: pt(cx - r, cy), control1: pt(cx - k, cy - r), control2: pt(cx - r, cy - k))
        p.addCurve(to: pt(cx, cy + r), control1: pt(cx - r, cy + k), control2: pt(cx - k, cy + r))
        p.closeSubpath()
        return p
    }
}

/// Semicírculo derecho del isotipo **neo** (naranja `#FF6A3D`, desplazado hacia abajo).
struct NeoRightSemicircle: Shape {
    func path(in rect: CGRect) -> Path {
        let side = min(rect.width, rect.height)
        let origin = CGPoint(x: rect.midX - side / 2, y: rect.midY - side / 2)
        func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: origin.x + x * side, y: origin.y + y * side)
        }
        let cx: CGFloat = 0.54
        let cy: CGFloat = 0.57
        let r: CGFloat = 0.42
        let k: CGFloat = r * 0.5522847498

        var p = Path()
        p.move(to: pt(cx, cy - r))
        p.addCurve(to: pt(cx + r, cy), control1: pt(cx + k, cy - r), control2: pt(cx + r, cy - k))
        p.addCurve(to: pt(cx, cy + r), control1: pt(cx + r, cy + k), control2: pt(cx + k, cy + r))
        p.closeSubpath()
        return p
    }
}

/// Isotipo bicolor oficial de **neo**: dos semicírculos enfrentados y desplazados
/// (izquierdo `#2B3BFF`, derecho `#FF6A3D`). Permite sobrescribir colores individuales (p. ej. blanco + naranja sobre tarjeta azul)
/// o renderizar en un solo tono mediante `monochromeColor`.
struct NeoIsotype: View {
    var monochromeColor: Color? = nil
    var leftColor: Color? = nil
    var rightColor: Color? = nil

    var body: some View {
        ZStack {
            NeoLeftSemicircle()
                .fill(monochromeColor ?? leftColor ?? Theme.blueSolid)
            NeoRightSemicircle()
                .fill(monochromeColor ?? rightColor ?? Theme.orangeSolid)
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

/// Forma monocromática combinada del isotipo **neo** (para marcas de agua o máscaras `Shape`).
struct CuyPayIsotype: Shape {
    func path(in rect: CGRect) -> Path {
        var combined = NeoLeftSemicircle().path(in: rect)
        combined.addPath(NeoRightSemicircle().path(in: rect))
        return combined
    }
}

#Preview {
    VStack(spacing: 24) {
        NeoIsotype()
            .frame(width: 140, height: 140)
        CuyPayIsotype()
            .fill(Theme.inkDeep)
            .frame(width: 80, height: 80)
    }
    .padding()
}
