// The JNI side of the model engine: com.indicity.game.LlmEngine's native methods.
// Strings cross as UTF-16 (Java's NewStringUTF can't take emoji); engine errors become
// java.io.IOException with the engine's plain words.
#include "engine.h"
#include "text_util.h"

#include <android/log.h>
#include <jni.h>

#include <exception>
#include <string>

namespace {

constexpr const char * TAG = "INDI_LLM";

std::string to_utf8(JNIEnv * env, jstring s) {
    if (s == nullptr) return "";
    const jsize n = env->GetStringLength(s);
    const jchar * chars = env->GetStringChars(s, nullptr);
    if (chars == nullptr) return "";
    std::string out = indi::utf16_to_utf8(reinterpret_cast<const char16_t *>(chars), (size_t) n);
    env->ReleaseStringChars(s, chars);
    return out;
}

jstring to_java(JNIEnv * env, const std::string & s) {
    const std::u16string u = indi::utf8_to_utf16(s);
    return env->NewString(reinterpret_cast<const jchar *>(u.data()), (jsize) u.size());
}

void throw_io(JNIEnv * env, const std::string & message) {
    if (env->ExceptionCheck()) return;          // a Java exception is already on its way
    jclass cls = env->FindClass("java/io/IOException");
    if (cls != nullptr) env->ThrowNew(cls, message.c_str());
}

indi::Engine * engine_of(jlong handle) { return reinterpret_cast<indi::Engine *>(handle); }

// Calls the Java Sink and reads the AtomicBoolean; a Java exception in the sink stops the answer.
struct JavaSink : indi::Sink {
    JNIEnv *  env;
    jobject   sink;
    jobject   stop;
    jmethodID m_progress = nullptr;
    jmethodID m_delta    = nullptr;
    jmethodID m_get      = nullptr;
    bool      failed     = false;

    JavaSink(JNIEnv * e, jobject s, jobject st) : env(e), sink(s), stop(st) {
        if (sink != nullptr) {
            jclass c = env->GetObjectClass(sink);
            m_progress = env->GetMethodID(c, "progress", "(III)V");
            m_delta    = env->GetMethodID(c, "delta", "(Ljava/lang/String;)V");
            env->DeleteLocalRef(c);
        }
        if (stop != nullptr) {
            jclass c = env->GetObjectClass(stop);
            m_get = env->GetMethodID(c, "get", "()Z");
            env->DeleteLocalRef(c);
        }
        if (env->ExceptionCheck()) failed = true;
    }

    void progress(int processed, int total, int cached) override {
        if (failed || m_progress == nullptr) return;
        env->CallVoidMethod(sink, m_progress, (jint) processed, (jint) total, (jint) cached);
        if (env->ExceptionCheck()) failed = true;
    }

    void delta(const std::string & text) override {
        if (failed || m_delta == nullptr) return;
        jstring js = to_java(env, text);
        if (js == nullptr) { failed = true; return; }
        env->CallVoidMethod(sink, m_delta, js);
        env->DeleteLocalRef(js);
        if (env->ExceptionCheck()) failed = true;
    }

    bool stop_requested() override {
        if (failed) return true;
        if (m_get == nullptr) return false;
        const jboolean v = env->CallBooleanMethod(stop, m_get);
        if (env->ExceptionCheck()) { failed = true; return true; }
        return v == JNI_TRUE;
    }
};

}  // namespace

extern "C" {

JNIEXPORT jboolean JNICALL
Java_com_indicity_game_LlmEngine_nativeInit(JNIEnv * env, jclass, jstring lib_dir) {
    const std::string dir = to_utf8(env, lib_dir);
    __android_log_print(ANDROID_LOG_INFO, TAG, "loading the CPU backends from %s", dir.c_str());
    try {
        const bool ok = indi::engine_init(dir, [](int level, const std::string & line) {
            const int prio = level >= 4 ? ANDROID_LOG_ERROR : level == 3 ? ANDROID_LOG_WARN : ANDROID_LOG_INFO;
            __android_log_write(prio, TAG, line.c_str());
        });
        __android_log_print(ok ? ANDROID_LOG_INFO : ANDROID_LOG_WARN, TAG, "backends: %s", ok ? indi::engine_backends().c_str() : "none");
        return ok ? JNI_TRUE : JNI_FALSE;
    } catch (const std::exception & e) {
        __android_log_print(ANDROID_LOG_ERROR, TAG, "the engine could not start: %s", e.what());
        return JNI_FALSE;
    }
}

JNIEXPORT jlong JNICALL
Java_com_indicity_game_LlmEngine_nativeCreate(JNIEnv *, jclass) {
    return reinterpret_cast<jlong>(new indi::Engine());
}

JNIEXPORT void JNICALL
Java_com_indicity_game_LlmEngine_nativeDestroy(JNIEnv *, jclass, jlong handle) {
    delete engine_of(handle);
}

JNIEXPORT jstring JNICALL
Java_com_indicity_game_LlmEngine_nativeLoad(JNIEnv * env, jclass, jlong handle, jstring path, jint n_ctx, jint max_ctx, jint kv_budget_mb) {
    indi::Engine * e = engine_of(handle);
    if (e == nullptr) { throw_io(env, "The model engine is not ready"); return nullptr; }
    try {
        return to_java(env, e->load(to_utf8(env, path), (int) n_ctx, (int) max_ctx, (int) kv_budget_mb));
    } catch (const indi::EngineError & err) {
        throw_io(env, err.what());
    } catch (const std::bad_alloc &) {
        e->unload();
        throw_io(env, "Not enough memory for this model");
    } catch (const std::exception & err) {
        e->unload();
        __android_log_print(ANDROID_LOG_ERROR, TAG, "load: %s", err.what());
        throw_io(env, std::string("The model could not be loaded: ") + err.what());
    }
    return nullptr;
}

// Where it runs now (changes when the context grows); "" when nothing is loaded.
JNIEXPORT jstring JNICALL
Java_com_indicity_game_LlmEngine_nativeHow(JNIEnv * env, jclass, jlong handle) {
    indi::Engine * e = engine_of(handle);
    return to_java(env, e == nullptr ? std::string() : e->how());
}

// The context's own memory in MB: {the cache, llama.cpp's working buffers}.
JNIEXPORT jintArray JNICALL
Java_com_indicity_game_LlmEngine_nativeMemory(JNIEnv * env, jclass, jlong handle) {
    indi::Engine * e = engine_of(handle);
    const jint v[2] = {e == nullptr ? 0 : (jint) e->kv_mb(), e == nullptr ? 0 : (jint) e->work_mb()};
    jintArray out = env->NewIntArray(2);
    if (out != nullptr) env->SetIntArrayRegion(out, 0, 2, v);
    return out;
}

JNIEXPORT jstring JNICALL
Java_com_indicity_game_LlmEngine_nativeChat(JNIEnv * env, jclass, jlong handle, jstring request, jobject sink, jobject stop) {
    indi::Engine * e = engine_of(handle);
    if (e == nullptr) { throw_io(env, "The model engine is not ready"); return nullptr; }
    JavaSink js(env, sink, stop);
    try {
        const std::string timings = e->chat(to_utf8(env, request), js);
        if (env->ExceptionCheck()) return nullptr;     // the sink threw: let it reach the caller
        return to_java(env, timings);
    } catch (const indi::EngineError & err) {
        throw_io(env, err.what());
    } catch (const std::bad_alloc &) {
        throw_io(env, "Not enough memory to answer");
    } catch (const std::exception & err) {
        __android_log_print(ANDROID_LOG_ERROR, TAG, "chat: %s", err.what());
        throw_io(env, std::string("The model engine had a problem: ") + err.what());
    }
    return nullptr;
}

}  // extern "C"
