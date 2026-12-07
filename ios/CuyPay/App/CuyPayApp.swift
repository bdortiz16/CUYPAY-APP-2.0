import SwiftUI
import UIKit

@MainActor
final class CuyPayAppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        Theme.configureAppearance()
        DepositNotificationManager.shared.configure()
        AppModel.registerBackgroundRefreshIfNeeded()
        return true
    }

    func application(
        _ application: UIApplication,
        didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
    ) {
        DepositNotificationManager.shared.handleDeviceToken(deviceToken)
    }

    func application(
        _ application: UIApplication,
        didFailToRegisterForRemoteNotificationsWithError error: any Error
    ) {
        _ = error
    }
}

@main
struct CuyPayApp: App {
    @UIApplicationDelegateAdaptor(CuyPayAppDelegate.self) private var appDelegate
    @State private var model = AppModel.live()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .appEnvironment(model)
                .tint(Theme.blue)
                .environment(\.font, Theme.bodyFont)
                .onChange(of: scenePhase) { _, newPhase in
                    model.handleScenePhase(newPhase)
                }
        }
    }
}

extension View {
    /// Inyecta `AppModel` y su `WalletStore` en el entorno (app y previews).
    @MainActor
    func appEnvironment(_ model: AppModel) -> some View {
        environment(model)
            .environment(model.store)
    }
}

/// Raíz: decide entre onboarding, login y la app; aplica la cubierta de privacidad y el bloqueo.
struct RootView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        ZStack {
            switch app.route {
            case .launching:
                SplashView()
            case .onboarding:
                OnboardingFlowView()
                    .transition(.opacity)
            case .login:
                LoginView()
                    .transition(.opacity)
            case .main:
                HomeView()
                    .transition(.opacity)
            }

            if app.isLocked && app.route == .main {
                LockView()
                    .transition(.opacity)
                    .zIndex(2)
            }

            if app.isPrivacyCoverVisible {
                PrivacyCoverView()
                    .transition(.opacity)
                    .zIndex(3)
            }
        }
        .task { await app.bootstrap() }
    }
}

struct SplashView: View {
    var body: some View {
        ZStack {
            BrandBackground()
            NeoLogo(size: 34)
        }
    }
}

/// Cubierta borrosa cuando la app pasa a segundo plano (oculta saldos en el selector de apps).
struct PrivacyCoverView: View {
    var body: some View {
        ZStack {
            Rectangle()
                .fill(.ultraThinMaterial)
            BrandBackground().opacity(0.6)
            VStack(spacing: 12) {
                NeoLogo(size: 32)
                Image(systemName: "lock.fill")
                    .font(.title2)
                    .foregroundStyle(.secondary)
            }
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}

/// Bloqueo tras más de 2 minutos en segundo plano.
struct LockView: View {
    @Environment(AppModel.self) private var app
    @State private var showPasswordLogin = false

    var body: some View {
        ZStack {
            Rectangle().fill(.regularMaterial).ignoresSafeArea()
            VStack(spacing: 28) {
                Spacer()
                NeoLogo(size: 30)
                Image(systemName: "faceid")
                    .font(.system(size: 64, weight: .light))
                    .foregroundStyle(Theme.blue)
                    .symbolEffect(.pulse, options: .repeating)
                Text("Neo está bloqueado")
                    .font(Theme.font(20, weight: .bold, relativeTo: .title3))
                Text("Por tu seguridad, confirma que eres tú para continuar.")
                    .font(Theme.font(15, weight: .regular, relativeTo: .subheadline))
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                Spacer()
                VStack(spacing: 12) {
                    PrimaryButton(title: "Desbloquear con Face ID", systemImage: "faceid") {
                        Task { await app.unlock() }
                    }

                    Button {
                        showPasswordLogin = true
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "key.horizontal")
                            Text("Ingresar con contraseña")
                        }
                        .font(Theme.font(15, weight: .semibold, relativeTo: .subheadline))
                        .foregroundStyle(Theme.blue)
                        .padding(.vertical, 6)
                    }

                    Button("Cerrar sesión") {
                        Task { await app.logout() }
                    }
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(.secondary)
                }
            }
            .padding(24)
        }
        .sheet(isPresented: $showPasswordLogin) {
            PasswordLoginSheet()
        }
    }
}

#Preview("Bloqueo") {
    LockView()
        .environment(AppModel.preview())
}
