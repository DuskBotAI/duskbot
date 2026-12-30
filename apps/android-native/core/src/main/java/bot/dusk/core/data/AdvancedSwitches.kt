package bot.dusk.core.data

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull

enum class AdvancedGroup { See, Controls, Developer }

/**
 * One switch of Settings > Advanced, saved as `features.<key>` on the person's settings. [normal] is its value in normal
 * mode; [inSet] means the top switch turns it on; [needs] is the piece it shows alongside, which turning it on turns on too.
 */
data class AdvancedFeature(val key: String, val group: AdvancedGroup, val normal: Boolean, val inSet: Boolean, val needs: String? = null)

/** The Advanced switches, after shared/advanced-features.ts and src/lib/feature-flags.ts. */
object AdvancedSwitches {
    const val MASTER = "advancedMode"

    val FEATURES: List<AdvancedFeature> = listOf(
        AdvancedFeature("advancedSteps", AdvancedGroup.See, normal = false, inSet = true),
        AdvancedFeature("advancedContext", AdvancedGroup.See, normal = false, inSet = true, needs = "advancedSteps"),
        AdvancedFeature("advancedCompactions", AdvancedGroup.See, normal = false, inSet = true),
        AdvancedFeature("advancedModelName", AdvancedGroup.See, normal = false, inSet = true),
        AdvancedFeature("advancedTurnUsage", AdvancedGroup.See, normal = false, inSet = true),
        AdvancedFeature("advancedStopStep", AdvancedGroup.Controls, normal = false, inSet = true, needs = "advancedSteps"),
        AdvancedFeature("advancedStopInComposer", AdvancedGroup.Controls, normal = false, inSet = true),
        AdvancedFeature("advancedTrace", AdvancedGroup.Developer, normal = false, inSet = true, needs = "advancedSteps"),
        AdvancedFeature("advancedTurnTiming", AdvancedGroup.Developer, normal = false, inSet = true),
        // also counts as a tool call wherever those are counted, so the top switch leaves it alone
        AdvancedFeature("acpPlanLines", AdvancedGroup.Developer, normal = false, inSet = false, needs = "advancedSteps"),
    )

    private fun feature(key: String) = FEATURES.firstOrNull { it.key == key } ?: throw IllegalArgumentException("no advanced switch $key")

    /** `features` of a `GET /api/config` answer. */
    fun features(config: JsonObject?): JsonObject? = config?.get("features") as? JsonObject

    private fun flag(features: JsonObject?, key: String): Boolean? = (features?.get(key) as? JsonPrimitive)?.takeIf { !it.isString }?.booleanOrNull

    fun master(features: JsonObject?): Boolean = flag(features, MASTER) == true

    /** The piece's own value when set, else what the top switch gives it. */
    fun ownOrMaster(features: JsonObject?, key: String): Boolean {
        val f = feature(key)
        flag(features, key)?.let { return it }
        return if (f.inSet && master(features)) true else f.normal
    }

    /** What its switch shows: off while the piece it needs is off. */
    fun on(features: JsonObject?, key: String): Boolean {
        val needs = feature(key).needs
        return ownOrMaster(features, key) && (needs == null || ownOrMaster(features, needs))
    }

    /** The patch the top switch saves: itself, and every piece of its set to match. */
    fun masterPatch(on: Boolean): JsonObject {
        val patch = LinkedHashMap<String, JsonPrimitive>()
        patch[MASTER] = JsonPrimitive(on)
        FEATURES.filter { it.inSet }.forEach { patch[it.key] = JsonPrimitive(on || it.normal) }
        return JsonObject(patch)
    }

    /** The patch one switch saves: flipped, and turning on the piece it needs along with it. */
    fun togglePatch(features: JsonObject?, key: String): JsonObject {
        val f = feature(key)
        val now = on(features, key)
        return if (!now && f.needs != null) JsonObject(mapOf(key to JsonPrimitive(true), f.needs to JsonPrimitive(true)))
        else JsonObject(mapOf(key to JsonPrimitive(!now)))
    }

    /** [features] with [patch] laid over it, to show a change before the place answers. */
    fun applied(features: JsonObject?, patch: JsonObject): JsonObject = JsonObject((features ?: JsonObject(emptyMap())) + patch)

    /** False when a place's older server dropped a key it does not know. */
    fun kept(patch: JsonObject, answer: JsonObject?): Boolean {
        val saved = features(answer)
        return patch.all { (key, value) -> flag(saved, key) == (value as? JsonPrimitive)?.booleanOrNull }
    }

    /** The PATCH body for [patch]: `{features: patch}`. */
    fun body(patch: JsonObject): JsonObject = JsonObject(mapOf("features" to patch))
}
