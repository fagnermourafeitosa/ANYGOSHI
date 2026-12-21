// Prints where the Mac is, as "latitude longitude" rounded to about a kilometer,
// or "denied" / "unavailable". It is an app of its own (see scripts/build.mjs)
// because macOS only gives a location to an app that says what it is for.
import AppKit
import CoreLocation

final class Finder: NSObject, CLLocationManagerDelegate {
  let manager = CLLocationManager()

  func start() {
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyKilometer
  }

  func finish(_ line: String) -> Never {
    print(line)
    fflush(stdout)
    exit(0)
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    switch manager.authorizationStatus {
    case .notDetermined:
      NSApplication.shared.activate()
      manager.requestWhenInUseAuthorization()
    case .denied, .restricted: finish("denied")
    default: manager.requestLocation()
    }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let place = locations.last?.coordinate else { return }
    finish(String(format: "%.2f %.2f", locale: Locale(identifier: "en_US_POSIX"), place.latitude, place.longitude))
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    finish((error as? CLError)?.code == .denied ? "denied" : "unavailable")
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let finder = Finder()
finder.start()
// Long enough for someone to answer macOS's question.
DispatchQueue.main.asyncAfter(deadline: .now() + 60) { finder.finish("unavailable") }
app.run()
