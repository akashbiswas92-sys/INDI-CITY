# The app's model engine: libindi_llm.so (engine.cpp + jni_bridge.cpp) on top of llama.cpp,
# built by Gradle for each Android ABI (app/build.gradle). llama.cpp's source is fetched from
# PyPI by android/tools/fetch_llama.sh into ./llama.cpp (git ignores it).
#
# As in llama.cpp's own Android example (examples/llama.android): shared libraries, the CPU
# backend as loadable libraries (GGML_BACKEND_DL) and, on arm64, one CPU library per kind of
# ARM chip (GGML_CPU_ALL_VARIANTS); LlmEngine loads the best one for the phone at run time
# (ggml_backend_load_all_from_path(nativeLibraryDir)).
cmake_minimum_required(VERSION 3.31.6)

project(indi_llm VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(LLAMA_DIR ${CMAKE_CURRENT_LIST_DIR}/llama.cpp)
if (NOT EXISTS ${LLAMA_DIR}/CMakeLists.txt OR NOT EXISTS ${LLAMA_DIR}/.indi-llama-source)
    message(FATAL_ERROR "The llama.cpp source is missing. Run: bash android/tools/fetch_llama.sh (Gradle normally does this first).")
endif()

if (NOT DEFINED ANDROID_ABI)
    message(FATAL_ERROR "This file builds the Android library; for a computer use android/tools/llm_host_test.")
endif()

# ---- llama.cpp: what to build ----
set(BUILD_SHARED_LIBS     ON  CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON    ON  CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS     OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS     OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES  OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER    OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP       OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_UI        OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL         OFF CACHE BOOL "" FORCE)
set(LLAMA_SUBPROCESS      OFF CACHE BOOL "" FORCE)
set(LLAMA_LLGUIDANCE      OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE           OFF CACHE BOOL "" FORCE)
set(GGML_BACKEND_DL       ON  CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE        OFF CACHE BOOL "" FORCE)

if (ANDROID_ABI STREQUAL "arm64-v8a")
    set(GGML_SYSTEM_ARCH      "ARM")
    set(GGML_CPU_ALL_VARIANTS ON  CACHE BOOL "" FORCE)
    set(GGML_OPENMP           ON  CACHE BOOL "" FORCE)
    # KleidiAI (ARM's extra kernels) stays OFF: llama.cpp would download its source from
    # GitHub while building, and every source of this build comes from the pinned PyPI package.
    # ggml's own ARM kernels (dot product, i8mm, SVE, SME variants above) are used instead.
    set(GGML_CPU_KLEIDIAI     OFF CACHE BOOL "" FORCE)
elseif (ANDROID_ABI STREQUAL "x86_64")
    # the emulator (debug builds only): one plain CPU library; SSE4.2 is part of Android's x86_64
    set(GGML_SYSTEM_ARCH      "x86")
    set(GGML_CPU_ALL_VARIANTS OFF CACHE BOOL "" FORCE)
    set(GGML_OPENMP           OFF CACHE BOOL "" FORCE)
    set(GGML_CPU_KLEIDIAI     OFF CACHE BOOL "" FORCE)
    set(GGML_SSE42            ON  CACHE BOOL "" FORCE)
    set(GGML_AVX              OFF CACHE BOOL "" FORCE)
    set(GGML_AVX2             OFF CACHE BOOL "" FORCE)
    set(GGML_FMA              OFF CACHE BOOL "" FORCE)
    set(GGML_F16C             OFF CACHE BOOL "" FORCE)
    set(GGML_BMI2             OFF CACHE BOOL "" FORCE)
else()
    message(FATAL_ERROR "The model engine is built for arm64-v8a and x86_64 only, not ${ANDROID_ABI}")
endif()

add_subdirectory(${LLAMA_DIR} build-llama)

# ---- the engine ----
add_library(indi_llm SHARED
    engine.cpp
    jni_bridge.cpp)
target_include_directories(indi_llm PRIVATE ${CMAKE_CURRENT_LIST_DIR})
target_link_libraries(indi_llm PRIVATE llama-common llama ggml log)
# (NDK 29 lays every library out for 16 KB memory pages by itself, as Android 15+ phones need)
