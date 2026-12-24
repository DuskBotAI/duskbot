import Capacitor
import SafariServices
import UIKit

@objc(ExternalBrowserPlugin)
public final class ExternalBrowserPlugin: CAPPlugin, CAPBridgedPlugin, SFSafariViewControllerDelegate, UIPopoverPresentationControllerDelegate {
    public let identifier = "ExternalBrowserPlugin"
    public let jsName = "DuskBrowser"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise)
    ]

    private weak var browser: SFSafariViewController?

    @objc func open(_ call: CAPPluginCall) {
        guard let raw = call.getString("url"), let url = URL(string: raw),
              let scheme = url.scheme?.lowercased(), ["http", "https"].contains(scheme) else {
            call.reject("A web URL is required")
            return
        }
        DispatchQueue.main.async {
            guard self.browser == nil, let presenter = self.presenter() else {
                call.reject("Unable to display browser")
                return
            }
            let browser = SFSafariViewController(url: url)
            browser.delegate = self
            browser.modalPresentationStyle = .popover
            if let popover = browser.popoverPresentationController {
                popover.delegate = self
                popover.sourceView = presenter.view
                popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 0, height: 0)
                popover.permittedArrowDirections = []
            }
            browser.presentationController?.delegate = self
            self.browser = browser
            presenter.present(browser, animated: true) { call.resolve() }
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.dismissBrowser { call.resolve() }
        }
    }

    public func safariViewControllerDidFinish(_ controller: SFSafariViewController) {
        guard browser === controller else { return }
        dismissBrowser()
    }

    public func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        if browser === presentationController.presentedViewController {
            browser = nil
        }
    }

    private func dismissBrowser(completion: (() -> Void)? = nil) {
        guard let browser, browser.presentingViewController != nil, !browser.isBeingDismissed else {
            completion?()
            return
        }
        browser.dismiss(animated: true) { [weak self, weak browser] in
            if self?.browser === browser { self?.browser = nil }
            completion?()
        }
    }

    private func presenter() -> UIViewController? {
        guard var presenter = bridge?.viewController?.viewIfLoaded?.window?.rootViewController else { return nil }
        while let next = presenter.presentedViewController {
            guard !next.isBeingDismissed else { return nil }
            presenter = next
        }
        guard presenter.viewIfLoaded?.window != nil else { return nil }
        return presenter
    }
}
