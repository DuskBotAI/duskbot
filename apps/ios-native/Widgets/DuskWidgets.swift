import SwiftUI
import WidgetKit

@main
struct DuskWidgets: WidgetBundle {
  var body: some Widget {
    BotsWidget()
    BotActivityWidget()
    CallBotControl()
    MessageBotControl()
  }
}
