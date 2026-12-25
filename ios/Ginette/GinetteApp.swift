import SwiftUI

@main
struct GinetteApp: App {
    var body: some Scene {
        WindowGroup {
            GameScreen()
                .ignoresSafeArea()
                .background(Color("Fond").ignoresSafeArea())
        }
    }
}
