# The host test of the app's model engine (Linux x86_64): builds the same engine core as the
# app (android/app/src/main/cpp/engine.cpp, without the JNI part) against llama.cpp and runs
# it on a small GGUF chat model. Never packaged into the app.
#
#   bash android/tools/fetch_llama.sh
#   cmake -S android/tools/llm_host_test -B <build dir> -DCMAKE_BUILD_TYPE=Release
#   cmake --build <build dir> -j
#   <build dir>/llm_host_test /path/to/SmolLM2-135M-Instruct-Q8_0.gguf
cmake_minimum_required(VERSION 3.22)
project(llm_host_test LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(ENGINE_DIR ${CMAKE_CURRENT_LIST_DIR}/../../app/src/main/cpp)
set(LLAMA_DIR  ${ENGINE_DIR}/llama.cpp)
if (NOT EXISTS ${LLAMA_DIR}/CMakeLists.txt)
    message(FATAL_ERROR "The llama.cpp source is missing. Run: bash android/tools/fetch_llama.sh")
endif()

# llama.cpp as static libraries, only what the engine needs
set(BUILD_SHARED_LIBS     OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON    ON  CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS     OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS     OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES  OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER    OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP       OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL         OFF CACHE BOOL "" FORCE)
set(LLAMA_SUBPROCESS      OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP           OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE        OFF CACHE BOOL "" FORCE)
add_subdirectory(${LLAMA_DIR} build-llama EXCLUDE_FROM_ALL)

add_executable(llm_host_test main.cpp ${ENGINE_DIR}/engine.cpp)
target_include_directories(llm_host_test PRIVATE ${ENGINE_DIR})
target_link_libraries(llm_host_test PRIVATE llama-common llama)

# The same engine core behind a line protocol on stdin/stdout (serve.cpp), for tests that drive
# it as the app does (e.g. the real game in a browser with a fake window.IndiApp).
add_executable(llm_host_serve serve.cpp ${ENGINE_DIR}/engine.cpp)
target_include_directories(llm_host_serve PRIVATE ${ENGINE_DIR})
target_link_libraries(llm_host_serve PRIVATE llama-common llama)
